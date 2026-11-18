import { searchSession } from './connections.mjs'
import { plan } from './planner.mjs'
import { readJSON, save } from './commands.mjs'

async function local(path, payload) {
  if (!payload.model || !/^[a-z0-9._:/-]{1,128}$/i.test(payload.model) || /cloud/i.test(payload.model)) {
    throw Error('Choose an installed local model with --model.')
  }
  let response
  try {
    response = await fetch('http://127.0.0.1:11434/api/' + path, { method:'POST', redirect:'error',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload), signal:AbortSignal.timeout(60000) })
  } catch { throw Error('The local model server did not respond. Check Ollama and the model name.') }
  if (!response.ok) throw Error('Local model request failed (HTTP ' + response.status + ').')
  return response.json()
}

function validateEmbedding(v) {
  if (!Array.isArray(v) || !v.length || v.length>2000 || !v.every(Number.isFinite) || !v.some(x=>x!==0)) {
    throw Error('Use a nonzero vector of 1 to 2,000 finite numbers.')
  }
  return v
}

export async function embed(model, input) {
  if (!input?.trim() || input.length > 8000) throw Error('Provide 1 to 8,000 characters to embed.')
  const {embeddings} = await local('embed',{model,input,truncate:false})
  return validateEmbedding(embeddings?.[0])
}

async function interpret(model, query) {
  const body = await local('chat',{model,stream:false,format:'json',options:{temperature:0},
    messages:[{role:'system',content:'Extract a search phrase and optional radius in meters. Output only JSON with query (string) and optional radius_m (positive integer). Do not add coordinates or invent distances.'},
      {role:'user',content:query}]})
  const object = JSON.parse(body.message.content)
  if (!object || typeof object.query !== 'string' || !object.query.trim() || object.query.length>80 ||
    Object.keys(object).some(k=> !['query','radius_m'].includes(k)) ||
    ('radius_m' in object && !(Number.isSafeInteger(object.radius_m) && object.radius_m>0 && object.radius_m<=20040000))) {
    throw Error('The model returned unsupported constraints. Enter the search manually.')
  }
  return {proposal:object,requiresReview:true}
}

async function backfill(flags) {
  if (!flags.config || !flags.catalog || !flags.field || !flags.out) throw Error('Specify --config, --field, --catalog with exported rows, and --out.')
  const {config} = plan(await readJSON(flags.config))
  const {key,table,vector,types} = config
  const field = flags.field
  if (!vector || !['text','varchar'].includes(types[field])) throw Error('Choose a configured vector column and one indexed text field.')
  const rows = await readJSON(flags.catalog)
  if (!Array.isArray(rows) || !rows.length || rows.length>100) throw Error('Export between 1 and 100 rows per batch.')
  const hex = value => "convert_from(decode('" + Buffer.from(value).toString('hex') + "', 'hex'), 'UTF8')"
  const sql = ['begin;', "set local search_path = pg_catalog, extensions;"]
  let dimensions
  for (const row of rows) {
    if (typeof row[key] !== 'string' || !row[key] || typeof row[field] !== 'string') throw Error('Export each primary key as a string and include the source text.')
    const values = await embed(flags.model,row[field])
    dimensions ??= values.length
    if (values.length !== dimensions) throw Error('Embedding dimensions changed during the batch.')
    sql.push(`update public."${table}" set "${vector}" = '${JSON.stringify(values)}'::vector
 where "${key}"::text = ${hex(row[key])} and "${field}" = ${hex(row[field])} and "${vector}" is null;`)
  }
  await save(flags.out, [...sql,'commit;',''].join('\n'))
  return {model:flags.model, dimensions, planned:rows.length, output:flags.out}
}

export async function run(command,flags) {
  if (command === 'backfill') return backfill(flags)
  const q = flags.query ?? flags.text
  if (typeof q !== 'string' || q.length > 8000) throw Error('Provide a query.')
  if (command === 'embed') return {model:flags.model,embedding:await embed(flags.model,q)}
  if (command === 'interpret') return interpret(flags.model,q)
  if (!/^[a-z][a-z0-9_]{0,37}$/.test(flags.table ?? '') || Array.from(q).length > 80) throw Error('Check the table name and the 80-character query limit.')
  const { url, headers } = searchSession(flags.project)
  const options = flags.options ? JSON.parse(flags.options) : {}
  if (!options || Array.isArray(options) || typeof options !== 'object') throw Error('Use a JSON object for options.')
  if (flags.embed) {
    options.mode ??= 'hybrid'
    options.embedding = await embed(flags.model,q)
  }
  if (options.embedding) validateEmbedding(options.embedding)
  const payload = {q, search_field:flags.field, comparison:flags.comparison, options:Object.keys(options).length ? options : undefined}
  if (flags.page) payload.page = JSON.parse(flags.page)
  const suffix = flags.page ? '_page' : ''
  const response = await fetch(url + '/rest/v1/rpc/kizunasearch_' + flags.table + suffix, {
    method:'POST', headers,
    redirect:'error',body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)
  })
  if (!response.ok) throw Error('Search returned HTTP ' + response.status + '. Check the installed function, options and caller permissions.')
  return flags.page ? {page:await response.json()} : {hits:await response.json()}
}
