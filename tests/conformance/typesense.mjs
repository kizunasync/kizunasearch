import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { startAuthenticatedFixture } from '../../examples/cmdk/demo/database.mjs'
import { plan } from '../../packages/cli/planner.mjs'
import { jsonRequest, startTypesense, success } from './typesense-engine.mjs'
import {
  accountantCollections, aclField, collections, companyDetailFields, companyFields, companyPickerFields,
  fixtureSQL, invoiceFields, invoiceLinks, invoicePlan, invoiceTextSamples, monitoringFields, registryFields,
  staffCollections,
} from './typesense-fixture.mjs'

const strict = { prefix: false, typo_tolerance: false, matching: 'all' }
const live = 'is_soft_deleted:=false'
const list = hits => hits.map(hit => hit.id)
const sorted = ids => ids.toSorted((a, b) => Number(a) - Number(b))
const tsIds = body => list(body.hits.map(hit => hit.document))
const pgIds = body => list(body.hits)
const assertIds = (actual, expected, label) => assert.deepEqual(sorted(actual), sorted(expected), label)
const fieldsFor = collection => ({
  aziende: companyFields, fatture: invoiceFields, monitoring_monitoraggi: monitoringFields,
  relevance: ['name', 'subtitle'], registry: registryFields,
})[collection] ?? ['name']

let typesense, pg, users
before(async t => {
  typesense = await startTypesense(t)
  pg = await startAuthenticatedFixture(fixtureSQL())
  const staffKey = actor => typesense.scopedKey([...staffCollections, 'relevance', 'registry'], {
    exclude_fields: aclField,
    filter_by: `${aclField}:=[${actor},all]`,
  })
  const accountant = await typesense.scopedKey(accountantCollections, { exclude_fields: aclField })
  const alice = await staffKey('alice')
  const bob = await staffKey('bob')
  users = {
    alice: { key: alice, jwt: pg.token({ app_role: 'staff', actor: 'alice', company_details: true }) },
    limited: { key: alice, jwt: pg.token({ app_role: 'staff', actor: 'alice', company_details: false }) },
    bob: { key: bob, jwt: pg.token({ app_role: 'staff', actor: 'bob', company_details: true }) },
    accountant: { key: accountant, jwt: pg.token({ app_role: 'accountant', actor: 'no_assignments' }) },
    unknown: { key: '', jwt: pg.token({ app_role: 'unknown', actor: 'alice', company_details: true }) },
    anon: { key: '', jwt: pg.anonToken() },
  }
}, { timeout: 180000 })

function tsParams(collection, q, params = {}) {
  return {
    q,
    query_by: fieldsFor(collection).join(','),
    filter_by: live,
    drop_tokens_threshold: 0,
    num_typos: 0,
    prefix: false,
    per_page: 100,
    ...params,
  }
}

function tsSearch(user, collection, q, params) {
  return typesense.search(collection, users[user].key, tsParams(collection, q, params))
}
function rpc(user, table, q, { search_field, options, page, basic = false } = {}) {
  return jsonRequest(pg.target, '/rpc/kizunasearch_' + table + (basic ? '' : '_page'),
    { Authorization: 'Bearer ' + users[user].jwt }, {
      q: q === '*' ? '' : q, search_field,
      options: { ...strict, ...(q === '*' && { mode: 'browse' }), ...options },
      ...(basic ? {} : { page: { limit: 100, ...page } }),
    })
}

async function sameHits({ user = 'alice', collection, table = collection, q, ts, pg: params, ids, ordered = false, label }) {
  const context = label ?? user + ' ' + collection + ' ' + q
  const [a, b] = await Promise.all([tsSearch(user, collection, q, ts), rpc(user, table, q, params)])
  const legacy = success(a, 'Typesense ' + context)
  const candidate = success(b, 'KizunaSearch ' + context)
  const check = ordered ? assert.deepEqual : assertIds
  check(tsIds(legacy), ids, 'Typesense ' + context)
  check(pgIds(candidate), ids, 'KizunaSearch ' + context)
  assert.equal(legacy.found, ids.length, 'Typesense found count for ' + context)
  assert.equal(candidate.total, ids.length, 'KizunaSearch total for ' + context)
  for (const hit of legacy.hits) assert(!Object.hasOwn(hit.document, aclField), context)
  for (const hit of candidate.hits) assert(!Object.hasOwn(hit.fields, aclField), context)
  return { legacy, candidate }
}

test('company list and palette search PEC with permission and the picker omits it', async () => {
  const listAndPalette = { collection: 'aziende', table: 'aziende_details', q: 'certalpha',
    ts: { query_by: companyDetailFields.join(','), prefix: true }, pg: { options: { prefix: true } }, ids: ['1'] }
  for (const label of ['company list with detail permission', 'palette with detail permission']) {
    const { legacy, candidate } = await sameHits({ ...listAndPalette, label })
    const hit = candidate.hits[0]
    const [[start, length]] = hit.positions.pec
    assert.equal(Array.from(hit.fields.pec).slice(start, start + length).join(''), 'certalpha')
    assert(legacy.hits[0].highlights.some(highlight =>
      highlight.field === 'pec' && highlight.snippet.includes('<mark>certalpha</mark>')))
  }
  for (const label of ['company list without detail permission', 'palette without detail permission']) {
    await sameHits({ user: 'limited', collection: 'aziende', q: 'certalpha', ts: { prefix: true },
      pg: { options: { prefix: true } }, ids: [], label })
    await sameHits({ user: 'limited', collection: 'aziende', q: 'ALFA001', ids: ['1'], label: label + ' by fiscal code' })
  }
  for (const [q, ids] of [['certalpha', []], ['sdialpha', ['1']], ['990011', ['1']]]) {
    await sameHits({ collection: 'aziende', table: 'aziende_picker', q,
      ts: { query_by: companyPickerFields.join(','), prefix: true }, pg: { options: { prefix: true } }, ids })
  }
  assertIds(pgIds(success(await rpc('limited', 'aziende_details', '*'), 'Restricted company details')), [],
    'A signed-in user without detail permission cannot use the detail projection')
  const projection = success(await rpc('limited', 'aziende', 'ALFA001'), 'Limited company projection')
  assert(!Object.hasOwn(projection.hits[0].fields, 'pec'))
  await sameHits({ ...listAndPalette, user: 'bob', ids: [], label: 'PEC assigned to another user' })
  await sameHits({ ...listAndPalette, q: 'certarchivio', ids: [], label: 'Soft-deleted PEC' })
})

test('the palette queries the invoice collection alongside its other live collections', async () => {
  const requests = ['aziende', 'creditori', 'collaboratori', 'fallimenti', 'fatture'].map(collection => ({
    collection, ...tsParams(collection, 'INV11', { per_page: 5 }),
  }))
  const { results } = success(await typesense.multiSearch(users.alice.key, requests), 'Federated palette queries')
  const expected = [[], [], [], [], ['11']]
  assert.deepEqual(results.map(tsIds), expected)
  const replacements = await Promise.all(requests.map(({ collection, q }) => rpc('alice', collection, q, {
    basic: true,
  })))
  assert.deepEqual(replacements.map((response, index) =>
    list(success(response, requests[index].collection))), expected)
  for (const table of invoiceLinks) {
    assert([401, 403].includes((await tsSearch('alice', table, 'INV11')).status), table)
    assert.equal((await rpc('alice', table, 'INV11')).status, 404, table)
  }
  const accountantRequests = ['creditori', 'fatture'].map(collection => ({
    collection, ...tsParams(collection, 'INV12', { per_page: 5 }),
  }))
  const accountant = success(await typesense.multiSearch(users.accountant.key, accountantRequests),
    'Accountant home palette')
  assert.deepEqual(accountant.results.map(tsIds), [[], ['12']])
  const accountantHits = await Promise.all(accountantRequests.map(({ collection, q }) => rpc(
    'accountant', collection, q, { basic: true },
  )))
  assert.deepEqual(accountantHits.map((result, index) =>
    list(success(result, accountantRequests[index].collection))), [[], ['12']])
  await sameHits({ collection: 'fatture', q: 'creditore11', ids: ['11'] })
  await sameHits({ collection: 'fatture', q: 'INV12', ids: [] })
})

const invoiceCases = [
  ['active', 'direzione:=attiva && stato:!=[bozza,legacy]',
    { filters: { direzione: 'attiva', stato: 'emessa' } }, ['11', '17', '19'], ['11', '12', '17', '19']],
  ['passive', 'direzione:=passiva && compenso:=false && stato:!=legacy',
    { filters: { direzione: 'passiva', compenso: false, stato: 'ricevuta' } }, ['13'], ['13']],
  ['fees', 'compenso:=true && stato:!=legacy',
    { filters: { compenso: true, stato: 'ricevuta' } }, ['14'], ['14']],
  ['drafts', 'stato:=bozza', { filters: { stato: 'bozza' } }, ['15'], ['15']],
  ['legacy', 'stato:=legacy', { filters: { stato: 'legacy' } }, ['16'], ['16']],
  ['recovery', 'in_recupero:=true', { filters: { in_recupero: true } }, ['13'], ['12', '13']],
  ['due through December 15', 'scadenza_prossima_yyyymmdd:<20261216',
    { ranges: { scadenza_prossima_yyyymmdd: { lte: 20261215 } } }, ['11', '14', '15', '16'], ['11', '14', '15', '16']],
  ['inclusive due range', 'scadenza_prossima_yyyymmdd:=[20261215..20261217]',
    { ranges: { scadenza_prossima_yyyymmdd: { gte: 20261215, lte: 20261217 } } }, ['11', '13'], ['11', '12', '13']],
  ['combined status, direction, recovery, fee and due', 'stato:=ricevuta && direzione:=passiva && in_recupero:=true && compenso:=false && scadenza_prossima_yyyymmdd:>=20261216',
    { filters: { stato: 'ricevuta', direzione: 'passiva', in_recupero: true, compenso: false },
      ranges: { scadenza_prossima_yyyymmdd: { gte: 20261216 } } }, ['13'], ['13']],
]

test('invoice store replays typed filters, inclusive bounds, browse and caller scope', async t => {
  for (const [label, filter, options, alice, accountant] of invoiceCases) {
    await t.test(label, async () => {
      for (const [user, ids] of [['alice', alice], ['accountant', accountant]]) {
        for (const q of ['*', 'Alfa']) {
          await sameHits({ user, collection: 'fatture', q, ts: { filter_by: live + ' && ' + filter },
            pg: { options }, ids, label: label + ' for ' + user + ' with ' + q })
        }
      }
    })
  }
})

test('each invoice text field can independently produce a hit in the store and palette', async () => {
  assert.deepEqual(Object.keys(invoiceTextSamples), invoiceFields)
  for (const [field, q] of Object.entries(invoiceTextSamples)) {
    await sameHits({ collection: 'fatture', q, ids: ['11'], label: 'Invoice match through ' + field })
    const palette = success(await rpc('alice', 'fatture', q, { basic: true }), 'Invoice palette match through ' + field)
    assert.deepEqual(list(palette), ['11'], field)
  }
})

test('invoice paging keeps sorted IDs, counts and facets across offsets and cursors', async () => {
  const expected = ['16', '15', '14', '11', '13', '19']
  const query = { filter_by: live + ' && scadenza_prossima_yyyymmdd:>=20261212',
    sort_by: 'scadenza_prossima_yyyymmdd:asc', per_page: 2, facet_by: 'stato' }
  const options = { ranges: { scadenza_prossima_yyyymmdd: { gte: 20261212 } } }
  const page = { limit: 2, sort_by: 'scadenza_prossima_yyyymmdd', facets: ['stato'] }
  const facetCounts = { bozza: 1, emessa: 2, legacy: 1, ricevuta: 2 }
  let cursor
  const seen = []
  for (let index = 1; index <= 3; index++) {
    const legacy = success(await tsSearch('alice', 'fatture', '*', { ...query, page: index }), 'Invoice offset page')
    const candidate = success(await rpc('alice', 'fatture', '*', { options, page: { ...page, cursor } }),
      'Invoice cursor page')
    const slice = expected.slice((index - 1) * 2, index * 2)
    assert.deepEqual(tsIds(legacy), slice)
    assert.deepEqual(pgIds(candidate), slice)
    assert.equal(legacy.found, expected.length)
    assert.equal(candidate.total, expected.length)
    assert.equal(candidate.groups, expected.length)
    assert.deepEqual(Object.fromEntries(legacy.facet_counts[0].counts.map(({ value, count }) => [value, count])), facetCounts)
    assert.deepEqual(Object.fromEntries(candidate.facets.stato.values.map(({ value, count }) => [value, count])), facetCounts)
    seen.push(...pgIds(candidate))
    cursor = candidate.next_cursor
    if (index < 3) assert.match(cursor, /^v1:/)
    if (index === 1) {
      assert.equal((await rpc('bob', 'fatture', '*', { options, page: { ...page, cursor } })).status, 400)
      assert.equal((await rpc('alice', 'fatture', 'Alfa', { options, page: { ...page, cursor } })).status, 400)
    }
  }
  assert.equal(cursor, null)
  assert.deepEqual(seen, expected)
})

test('invoice grouping keeps the first visible hit in each state and counts the ungrouped rows', async () => {
  const legacy = success(await tsSearch('alice', 'fatture', '*', {
    filter_by: live + ' && scadenza_prossima_yyyymmdd:>=20261212', sort_by: 'scadenza_prossima_yyyymmdd:asc',
    group_by: 'stato', group_limit: 1,
  }), 'Typesense invoice groups')
  const candidate = success(await rpc('alice', 'fatture', '*', {
    options: { ranges: { scadenza_prossima_yyyymmdd: { gte: 20261212 } } },
    page: { group_by: 'stato', sort_by: 'scadenza_prossima_yyyymmdd' },
  }), 'KizunaSearch invoice groups')
  assert.deepEqual(legacy.grouped_hits.map(group => tsIds(group)), [['16'], ['15'], ['14'], ['11']])
  assert.deepEqual(pgIds(candidate), ['16', '15', '14', '11'])
  assert.equal(legacy.found, candidate.groups)
  assert.equal(candidate.total, 6)
})

test('monitoraggio picker searches the monitoraggi collection by each company identifier', async () => {
  for (const q of ['Alfa', 'ALFA001', '990011']) {
    for (const [user, ids] of [['alice', ['21']], ['bob', ['23']], ['accountant', []]]) {
      const ts = { filter_by: live + ' && tipo_monitoraggio:=modifica_curatore' }
      const pg = { options: { filters: { tipo_monitoraggio: 'modifica_curatore' } } }
      if (user === 'accountant') {
        assert([401, 403].includes((await tsSearch(user, 'monitoring_monitoraggi', q, ts)).status))
        const result = success(await rpc(user, 'monitoring_monitoraggi', q, pg), 'Disallowed picker scope')
        assert.deepEqual([result.hits, result.total], [[], 0])
      } else {
        await sameHits({ user, collection: 'monitoring_monitoraggi', q, ts, pg, ids })
      }
    }
  }
  await sameHits({ collection: 'monitoring_monitoraggi', q: '*',
    ts: { filter_by: live + ' && tipo_monitoraggio:=aggiornamento_anagrafica' },
    pg: { options: { filters: { tipo_monitoraggio: 'aggiornamento_anagrafica' } } }, ids: ['22'] })
  await sameHits({ collection: 'monitoring_aziende', q: 'Alfa', ids: [] })
})

test('accountant key and row policies agree on the exact collection and row scope', async () => {
  const roleScope = {
    fatture: ['11', '12', '13', '14', '15', '16', '17', '18', '19'],
    collaboratori: ['1', '2', '3'],
    creditori: ['1', '2', '3'],
  }
  assert.deepEqual(accountantCollections.toSorted(), Object.keys(roleScope).sort())
  for (const collection of Object.keys(collections)) {
    const table = collection === 'fatture' ? 'fatture_scope' : collection
    if (Object.hasOwn(roleScope, collection)) {
      await sameHits({ user: 'accountant', collection, table, q: '*', ts: { filter_by: '' },
        ids: roleScope[collection] })
    } else {
      assert([401, 403].includes((await tsSearch('accountant', collection, '*')).status), collection)
      const response = await rpc('accountant', table, '*')
      if (invoiceLinks.includes(collection)) {
        assert.equal(response.status, 404, collection)
        continue
      }
      const result = success(response, 'Accountant denied rows in ' + table)
      assert.deepEqual([result.hits, result.total, result.groups, result.facets], [[], 0, 0, {}], table)
    }
  }
  await sameHits({ user: 'alice', collection: 'fatture', q: '*', ids: ['11', '13', '14', '15', '16', '17', '19'] })
  await sameHits({ user: 'bob', collection: 'fatture', q: '*', ids: ['12', '17'] })
  for (const user of ['anon', 'unknown']) {
    assert([401, 403].includes((await tsSearch(user, 'fatture', '*')).status), user)
    const result = await rpc(user, 'fatture', '*')
    if (user === 'anon') assert([401, 403].includes(result.status), user)
    else assert.deepEqual(pgIds(success(result, user)), [])
  }
})

test('lexical parity covers words across fields, exact queries, prefixes and rank', async () => {
  await sameHits({ collection: 'relevance', q: 'wireless headphones', ids: ['31', '34'] })
  for (const [prefix, ids] of [[false, []], [true, ['31', '34']]]) {
    await sameHits({ collection: 'relevance', q: 'wireless headph', ts: { prefix },
      pg: { options: { prefix } }, ids })
  }
  await sameHits({ collection: 'relevance', q: 'wireless', ts: { sort_by: 'priority:desc' },
    pg: { page: { sort_by: 'priority', descending: true } }, ids: ['31', '32', '34'], ordered: true })
  const { legacy, candidate } = await sameHits({ collection: 'relevance', q: 'Caffè', ids: ['36'] })
  assert(legacy.hits[0].highlights.some(highlight => highlight.matched_tokens.includes('Caffè')))
  assert.deepEqual(candidate.hits[0].positions.name, [[0, 5]])
})

test('typo tolerance can be disabled and enabled, and higher field weight takes precedence', async () => {
  await sameHits({ collection: 'relevance', q: 'speker', ids: [] })
  await sameHits({ collection: 'relevance', q: 'speker', ts: { num_typos: 1 },
    pg: { options: { typo_tolerance: true } }, ids: ['32'] })
  const { legacy, candidate } = await sameHits({ collection: 'relevance', q: 'headphones',
    ts: { query_by_weights: '5,1', text_match_type: 'max_weight', prioritize_exact_match: false },
    ids: ['31', '33', '34'] })
  assert.equal(tsIds(legacy).at(-1), '34')
  assert.equal(pgIds(candidate).at(-1), '34')
})

test('replays the earlier Italian name, company and identifier searches', async t => {
  const cases = [
    { q: 'acme srl', ids: ['41', '42', '43', '44'] },
    { q: 'acme s.r.l.', ids: ['41', '42', '43', '44'] },
    { q: 'srl', field: 'company', ids: ['41', '42', '43', '44'] },
    { q: 'ada neri sart', prefix: true, ids: ['45'] },
    { q: '— ada « neri » sart …', prefix: true, ids: ['45'] },
    { q: 'ada bianchi sart', prefix: true, typos: 1, ids: ['46'] },
    { q: 'rossi', prefix: true, ids: ['50', '51'], ordered: true },
    { q: 'ross', prefix: true, ids: ['50', '51', '52', '53'] },
    { q: 'damico', ids: ['54'] },
    { q: 'annamaria', ids: ['54'] },
    { q: 'mancino', prefix: true, typos: 1, ids: ['55'] },
    { q: 'ada ada ada ada ada ada ada ada ada bianchi', prefix: true, ids: ['46'] },
  ]
  for (const { q, field, prefix = false, typos = 0, ids, ordered } of cases) {
    await t.test(q, () => sameHits({
      collection: 'registry', q, ids, ordered,
      ts: { query_by: field ?? registryFields.join(','), prefix, num_typos: typos },
      pg: { search_field: field, options: { prefix, typo_tolerance: typos > 0 } },
    }))
  }
})

test('records search-contract gaps that a migration must account for', async t => {
  await t.test('a single function cannot target a multi-field subset of the indexed columns', async () => {
    const legacy = success(await tsSearch('alice', 'aziende', 'certalpha', {
      query_by: companyPickerFields.join(','), prefix: true,
    }), 'Typesense picker')
    const allFields = success(await rpc('alice', 'aziende_details', 'certalpha'), 'KizunaSearch with all detail fields')
    const subset = success(await rpc('alice', 'aziende_details', 'ALFA001', {
      search_field: companyPickerFields.join(','),
    }), 'KizunaSearch with a multi-field selector')
    assert.deepEqual([tsIds(legacy), pgIds(allFields), pgIds(subset)], [[], ['1'], []])
  })
  await t.test('Typesense can drop a word while strict KizunaSearch requires all words', async () => {
    const legacy = success(await tsSearch('alice', 'relevance', 'wireless nonexistent', {
      drop_tokens_threshold: 1,
    }), 'Typesense word dropping')
    const required = success(await rpc('alice', 'relevance', 'wireless nonexistent'), 'KizunaSearch matching all words')
    const fill = success(await rpc('alice', 'relevance', 'wireless nonexistent', {
      options: { matching: 'fill' },
    }), 'KizunaSearch fill')
    assertIds(tsIds(legacy), ['31', '32', '34'])
    assert.deepEqual(pgIds(required), [])
    assertIds(pgIds(fill), ['31', '32', '34'])
    assert(fill.hits.every(hit => hit.missing.join() === 'nonexistent'))
  })
  await t.test('default matching can include extra partial hits after complete matches', async () => {
    const q = 'wireless headphones'
    const legacy = success(await typesense.search('relevance', users.alice.key, {
      q, query_by: 'name,subtitle', filter_by: live,
    }), 'Typesense defaults')
    const candidate = success(await jsonRequest(pg.target, '/rpc/kizunasearch_relevance_page',
      { Authorization: 'Bearer ' + users.alice.jwt }, { q }), 'KizunaSearch defaults')
    assertIds(tsIds(legacy), ['31', '34'])
    assertIds(pgIds(candidate).slice(0, 2), ['31', '34'])
    assert(candidate.hits.slice(2).some(hit => hit.id === '32' && hit.missing.includes('headphones')))
  })
  await t.test('invoice text and filter columns share the planner capacity', () => {
    assert.equal(plan(invoicePlan).config.search.length, 16)
    assert.throws(() => plan({ ...invoicePlan, search: [...invoicePlan.search, 'saldata'] }), /16/)
  })
  await t.test('a filter-only string also participates in a KizunaSearch all-fields query', async () => {
    const legacy = success(await tsSearch('alice', 'fatture', 'attiva'), 'Typesense invoice fields')
    const candidate = success(await rpc('alice', 'fatture', 'attiva'), 'KizunaSearch with direction indexed')
    assert.deepEqual(tsIds(legacy), [])
    assertIds(pgIds(candidate), ['11', '15', '16', '17', '19'])
  })
  await t.test('an overdue-date range alone does not reproduce the saved filter that excludes drafts', async () => {
    const legacy = success(await tsSearch('alice', 'fatture', '*', {
      filter_by: live + ' && stato:!=bozza && scadenza_prossima_yyyymmdd:<20261216',
    }), 'Typesense overdue filter')
    const candidate = success(await rpc('alice', 'fatture', '*', {
      options: { ranges: { scadenza_prossima_yyyymmdd: { lte: 20261215 } } },
    }), 'KizunaSearch overdue range')
    assertIds(tsIds(legacy), ['11', '14', '16'])
    assertIds(pgIds(candidate), ['11', '14', '15', '16'])
  })
  await t.test('Typesense treats an excluded word as an operator in the query string', async () => {
    const legacy = success(await tsSearch('alice', 'relevance', 'wireless -headphones'), 'Typesense exclusion')
    const candidate = success(await rpc('alice', 'relevance', 'wireless -headphones'), 'KizunaSearch literal query')
    assertIds(tsIds(legacy), ['32'])
    assertIds(pgIds(candidate), ['31', '34'])
  })
  await t.test('a prefix in an earlier word can change the set of strict results', async () => {
    const q = 'livia moran sart'
    const legacy = success(await tsSearch('alice', 'registry', q, { prefix: true, num_typos: 1 }),
      'Typesense earlier prefix')
    const candidate = success(await rpc('alice', 'registry', q, {
      options: { prefix: true, typo_tolerance: true },
    }), 'KizunaSearch earlier prefix')
    assert.deepEqual(tsIds(legacy), [])
    assert.deepEqual(pgIds(candidate), ['47'])
    assert.deepEqual(candidate.hits[0].missing, [])
  })
  await t.test('tied matches can have a different order even when the hit set agrees', async () => {
    const { legacy, candidate } = await sameHits({ collection: 'registry', q: 'acme srl',
      ids: ['41', '42', '43', '44'] })
    assert.deepEqual(tsIds(legacy), ['44', '43', '42', '41'])
    assert.deepEqual(pgIds(candidate), ['41', '42', '43', '44'])
  })
})
