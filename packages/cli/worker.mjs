import { createHash } from 'node:crypto'
import { readJSON, save } from './commands.mjs'
import { embed } from './intelligence.mjs'
import { embeddingTarget, modelSpec, refreshGuard, refreshPlan } from './refresh.mjs'

const sha = value => createHash('sha256').update(value).digest('hex')
const literal = value => "convert_from(decode('" + Buffer.from(value).toString('hex') + "', 'hex'), 'UTF8')"

function validateJobs(rows, model, revision) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) {
    throw Error('Provide a JSON array of 1 to 100 exported jobs.')
  }
  const ids = new Set()
  for (const job of rows) {
    if (!job || typeof job !== 'object' || typeof job.id !== 'string' || !job.id ||
      job.id.includes('\0') || ids.has(job.id) || typeof job.input !== 'string' ||
      !job.input.trim() || job.input.includes('\0') || job.input_hash !== sha(job.input) ||
      !Number.isInteger(job.dimensions) || job.dimensions < 1 || job.dimensions > 2000 ||
      !Number.isSafeInteger(job.attempts) || job.attempts < 0 || job.attempts >= 2147483647 ||
      typeof job.source_version !== 'string' || !/^\d{1,10}$/.test(job.source_version) ||
      typeof job.generation !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(job.generation) ||
      job.generation !== rows[0].generation || job.dimensions !== rows[0].dimensions ||
      job.model !== model || job.revision !== revision) {
      throw Error('Use an unmodified export from one generation and confirm its model and revision.')
    }
    ids.add(job.id)
  }
}

async function verifyLocal(model, revision) {
  const response = await fetch('http://127.0.0.1:11434/api/tags', {
    redirect: 'error', signal: AbortSignal.timeout(5000),
  }).catch(() => null)
  if (!response?.ok) throw Error('Could not inspect installed models. Check the local Ollama server.')
  const { models } = await response.json()
  const local = models?.find(m => m.name === model)
  if (!local || local.digest !== revision || local.remote_model || local.remote_host) {
    throw Error('The local model name or digest differs from the reviewed generation.')
  }
}

function completion(target, row, values) {
  const { key, vector, schema, relation } = target
  const id = `(jsonb_populate_record(null::${relation}, jsonb_build_object('${key}', ${literal(row.id)})))."${key}"`
  const record = values
    ? `update ${relation} set "${vector}" = '${JSON.stringify(values)}'::extensions.vector
      where "${key}" = job.source_id and "${vector}" is null;
    delete from ${schema}.failures where source_id = job.source_id;
    completed := completed + 1;`
    : `insert into ${schema}.failures (source_id, input_hash, source_version, attempts)
      values (job.source_id, job.input_hash, job.source_version, job.attempts + 1)
      on conflict (source_id) do update set input_hash = excluded.input_hash,
        source_version = excluded.source_version, attempts = excluded.attempts,
        failed_at = clock_timestamp();
    failed := failed + 1;`
  return `  perform 1 from ${relation} where "${key}" = ${id} for update;
  select source_id, input_hash, source_version, attempts into job
  from ${schema}.jobs where source_id = ${id}
    and state in ('pending', 'failed') and generation = '${row.generation}'
    and input_hash = '${row.input_hash}' and source_version = '${row.source_version}'
    and model = '${row.model}' and revision = '${row.revision}'
    and attempts = ${row.attempts} and dimensions = ${row.dimensions};
  if found then
    ${record}
  else
    skipped := skipped + 1;
  end if;`
}

export async function processJobs(config, flags, rows) {
  const target = embeddingTarget(config, flags.field)
  const { model, revision } = modelSpec(flags.model, flags.revision)
  validateJobs(rows, model, revision)
  await verifyLocal(model, revision)
  let failed = 0
  const statements = []
  for (const row of [...rows].sort((a, b) => a.id < b.id ? -1 : 1)) {
    const values = await embed(model, row.input).catch(() => null)
    if (values && values.length !== row.dimensions) {
      throw Error('The model output size differs from the vector column. No SQL was saved.')
    }
    if (!values) failed++
    statements.push(completion(target, row, values))
  }
  await verifyLocal(model, revision)
  const sql = `begin;
set local lock_timeout = '3s';
set local search_path = pg_catalog;
${refreshGuard(target)}
do $batch$
declare
  job record;
  completed int := 0;
  failed int := 0;
  skipped int := 0;
begin
${statements.join('\n\n')}
  raise notice 'Stored %, failed %, skipped % stale or repeated jobs.', completed, failed, skipped;
end
$batch$;
commit;
`
  return { sql, failed, planned: rows.length - failed, model, revision, operation: 'work' }
}

export async function embeddings(operation, flags) {
  if (flags.apply || flags.management || !flags.config) {
    throw Error('Use --config FILE. Embedding operations only prepare SQL for review.')
  }
  const config = await readJSON(flags.config)
  let result
  if (operation === 'work') {
    if (!flags.catalog || !flags.out) throw Error('Supply --catalog jobs.json and a new --out SQL file.')
    result = await processJobs(config, flags, await readJSON(flags.catalog))
  } else {
    if (flags.catalog) throw Error('Only work reads a job export.')
    const limit = flags.limit === undefined ? undefined : Number(flags.limit)
    result = refreshPlan(config, { ...flags, operation, limit })
  }
  const sha256 = sha(result.sql)
  if (flags.sha256 && flags.sha256 !== sha256) throw Error('The SQL digest differs from the reviewed draft.')
  if (!flags.out) return { ...result, sha256 }
  await save(flags.out, result.sql)
  const { sql, ...summary } = result
  return { ...summary, sha256, output: flags.out }
}
