import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mock } from 'node:test'
import { plan } from './planner.mjs'
import { embeddingTarget, refreshPlan } from './refresh.mjs'
import { processJobs } from './worker.mjs'

export async function verifyRefresh(sql) {
  const config = plan({
    table: 'reading', key: 'id', vector: 'embedding',
    search: ['title', 'listed'], types: { title: 'text', listed: 'bool' },
  }).config
  const flags = {
    field: 'title', model: 'test:local', revision: createHash('sha256').update('fixture').digest('hex'),
    eligible: 'listed',
  }
  const { schema } = embeddingTarget(config, flags.field)
  const run = (operation, limit) => sql(refreshPlan(config, { ...flags, operation, limit }).sql)
  const jobs = (operation = 'backfill', limit) => JSON.parse(run(operation, limit))
  const counts = () => run('status').split('|').slice(-4).map(Number)
  sql(`create table public.reading(id uuid primary key default gen_random_uuid(), title text,
    listed boolean, embedding extensions.vector(3));
    alter table public.reading enable row level security;
    grant select, insert, update on public.reading to authenticated;
    create policy reading_visible on public.reading for all to authenticated using (listed) with check (listed);
    insert into public.reading(title,listed) values
      ('First book',true), ('Second book',true),('Private book',false),('   ',true);`)
  sql(plan(config).sql)
  run('setup')
  assert.equal(sql(`select has_schema_privilege('authenticated','${schema}','USAGE')`), 'f')
  assert.equal(sql(`select has_table_privilege('anon','${schema}.jobs','SELECT')`), 'f')
  assert.deepEqual(counts(), [0,2,0,2])
  assert.equal(jobs('backfill', 1).length, 1)
  const batch = jobs()
  let failing = true
  const transport = mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url.endsWith('/tags')) return Response.json({ models: [{ name: flags.model, digest: flags.revision }] })
    const { input } = JSON.parse(opts.body)
    if (failing && input === 'Second book') return new Response('', { status: 503 })
    return Response.json({ embeddings: [[1,0,0]] })
  })
  try {
    const initial = await processJobs(config, flags, batch)
    assert.equal(initial.failed, 1)
    assert(!initial.sql.includes('First book'))
    sql(initial.sql)
    assert.deepEqual(counts(), [1,0,1,2])
    sql(initial.sql)
    assert.equal(jobs('retry')[0].attempts, 1)
    assert.equal(jobs().length, 0)
    failing = false
    sql((await processJobs(config, flags, jobs('retry'))).sql)
    assert.deepEqual(counts(), [2,0,0,2])
    sql(`set role authenticated; update public.reading set title = 'Changed' where title = 'First book';`)
    assert.deepEqual(counts(), [1,1,0,2])
    assert.equal(sql(`select embedding is null from public.reading where title = 'Changed'`), 't')
    const stale = await processJobs(config, flags, jobs())
    sql(`update public.reading set title = 'Changed twice' where title = 'Changed';`)
    sql(stale.sql)
    assert.deepEqual(counts(), [1,1,0,2])
    const hidden = await processJobs(config, flags, jobs())
    sql(`update public.reading set listed = false where title = 'Changed twice';`)
    sql(hidden.sql)
    assert.deepEqual(counts(), [1,0,0,3])
    sql(`insert into public.reading(title,listed) values ('Second book',true);`)
    failing = true
    sql((await processJobs(config, flags, jobs())).sql)
    assert.equal(jobs('retry').length, 1)
    sql(`delete from public.reading where title = 'Second book' and embedding is null;`)
    assert.equal(sql(`select count(*) from ${schema}.failures`), '0')
    assert.equal(jobs('retry').length, 0)
    assert.equal(sql(`set role authenticated; select count(*) from public.kizunasearch_reading('Second');`), '1')
    console.log('Verified queue access, invalidation, version checks, retries, idempotence, eligibility and deletion.')
  } finally {
    transport.mock.restore()
  }
}
