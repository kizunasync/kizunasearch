import assert from 'node:assert/strict'
import test from 'node:test'
import { fromCatalog } from '../generated/planner.mjs'
import { columnHelp } from '../.vitepress/theme/column-help.mjs'
import { readSchema } from '../.vitepress/theme/schema-input.mjs'
import {
  analyticsAllowed, grantChoice, isolatePrivatePages, promptForConsent, publicPage, readChoice,
  saveChoice, syncAnalytics,
} from '../.vitepress/theme/analytics.mjs'
import { origin, pages } from '../navigation.mjs'
import { publicHtml } from '../scripts/public-html.mjs'
import { version } from '../generated/release.mjs'
import { sdkNotice } from '../shared/availability.mjs'
import { sectionAt } from '../.vitepress/theme/section-links.mjs'

test('section links follow the sticky header and leave the introduction unfragmented', () => {
  const headings = [
    { id: 'setup', top: -52, margin: 64 },
    { id: 'install', top: 92.25, margin: 88 },
    { id: 'verify', top: 394, margin: 64 },
  ]
  assert.equal(sectionAt([], 50, 20), '')
  assert.equal(sectionAt(headings, 0, 0), '')
  assert.equal(sectionAt(headings.slice(1), 60, 110), '')
  assert.equal(sectionAt(headings, 60, 110), 'setup')
  headings[1].top = 91.75
  assert.equal(sectionAt(headings, 61, 109), 'install')
  assert.equal(sectionAt(headings, 169, 0.5), 'verify')
})

test('only clients awaiting publication direct readers to the native RPC', () => {
  for (const id of ['vanilla', 'typescript', 'react', 'expo', 'vue', 'svelte', 'swift', 'kotlin']) {
    assert.equal(sdkNotice(id), '', id)
  }
  for (const id of ['dart', 'python', 'csharp']) {
    assert.match(sdkNotice(id), /Supabase RPC/, id)
  }
})

test('pinned package examples keep their text without exposing unrelated addresses', () => {
  const spec = 'kizunasearch@' + version
  for (const command of [spec, 'npx ' + spec + ' --version']) {
    const input = '<code>' + command + '</code>'
    const visible = '<code><!--email_off-->' + command + '<!--/email_off--></code>'
    const unrelated = '<code>owner@example.org</code><code>' + spec + ' owner@example.org</code>'
    assert.equal(publicHtml('agents/mcp', input + unrelated), visible + unrelated)
    assert.equal(publicHtml('reference/cli', visible), visible)
  }
})

test('only the public contact in the home footer and legal notices gets a script-free mail link', () => {
  const support = '<a href="mailto:team@smartsquad.io" target="_blank">team@smartsquad.io</a>'
  const wrapped = '<!--email_off-->' + support + '<!--/email_off-->'
  const other = '<a href="mailto:other@example.org">other@example.org</a>'
  const mismatched = support.replace('>team@', '>other@')
  const input = support + other + mismatched + support
  const expected = wrapped + other + mismatched + wrapped
  for (const page of ['privacy', 'terms']) {
    assert.equal(publicHtml(page, input), expected)
    assert.equal(publicHtml(page, expected), expected)
  }
  const footer = '<a href="mailto:team@smartsquad.io">Contact</a>'
  const publicFooter = '<!--email_off-->' + footer + '<!--/email_off-->'
  assert.equal(publicHtml('index', footer + input), publicFooter + input)
  assert.equal(publicHtml('index', publicFooter), publicFooter)
  assert.equal(publicHtml('terms', footer), footer)
  assert.equal(publicHtml('guide', footer + input), footer + input)
})

test('Studio accepts the tables cell, a raw editor export and JSON-encoded cells', () => {
  const tables = [{
    name: 'invoices', key: 'id', rls: true,
    columns: [{ name: 'id', type: 'uuid' }, { name: 'amount', type: 'numeric(14,2)' }],
  }]
  for (const value of [tables, { tables }, [{ tables }], [{ tables: JSON.stringify(tables) }], JSON.stringify(tables)]) {
    const data = readSchema(JSON.stringify(value), fromCatalog)
    assert.equal(data.error, '')
    assert.equal(data.tables.length, 1)
    assert.equal(data.columns, 2)
    assert.equal(data.tables[0].columns[1].type, 'numeric(14,2)')
  }
})

test('Studio explains each import failure without echoing the supplied input', () => {
  for (const [input, message] of [
    [' ', /^$/], ['-- Read metadata\nselect 1', /SQL/], ['with c as (', /SQL/],
    ['sb_example', /key/], ['postgresql://example', /URL/], ['https://example.com', /URL/],
    ['[]', /no public tables/], ['[{', /incomplete/], ['{"tables":[{}]}', /column types/],
  ]) {
    const result = readSchema(input, fromCatalog)
    assert.deepEqual(result.tables, [])
    assert.match(result.error, message)
    if (input.length > 4) assert(!result.error.includes(input))
  }
})

test('display-only fields get a useful alternative for their storage type', () => {
  for (const [type, message] of [
    ['date', /timestamp/], ['extensions.vector(384)', /Embedding/], ['json', /generated/],
    ['geography(Point,4326)', /Location/], ['geometry', /WGS 84/], ['money', /numeric/],
    ['bytea', /file name/], ['char(4)', /text/], ['uuid[]', /uuid/], ['custom', /immutable/],
  ]) assert.match(columnHelp(type), message)
})

function zone(name) {
  return { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: name }) }) }
}

function browser(path = '/') {
  const tags = new Map()
  const preferences = new Map()
  const navigation = []
  return {
    tags, preferences, navigation, navigator: {},
    localStorage: {
      getItem: key => preferences.get(key) ?? null,
      setItem: (key, value) => preferences.set(key, value),
    },
    location: Object.assign(new URL(path, origin), {
      assign: href => navigation.push(href),
      reload: () => navigation.push('reload'),
    }),
    document: {
      getElementById: id => tags.get(id),
      createElement: name => ({ name }),
      head: { appendChild: tag => tags.set(tag.id, tag) },
      cookie: '',
    },
  }
}

test('only public production pages without query state can load analytics', () => {
  for (const { slug } of pages) {
    const path = '/' + (slug === 'index' ? '' : slug)
    const expected = slug !== 'studio' && !path.startsWith('/examples/')
    assert.equal(publicPage(new URL(path, origin)), expected, path)
  }
  assert(publicPage(new URL('/privacy#optional-analytics', origin)))
  for (const path of ['/studio', '/demos/cmdk', '/api/search', '/?q=product', '/#access_token=example',
    'http://127.0.0.1:64420/', 'https://preview.example.org/', '/missing']) {
    const b = browser(path)
    assert(saveChoice(b, true))
    syncAnalytics(b)
    assert.equal(b.tags.size, 0)
    assert.equal(b.dataLayer, undefined)
  }
})

test('GTM needs opt-in, initializes once and is disabled on withdrawal', () => {
  const b = browser('/intro')
  b.Intl = zone('Europe/Rome')
  assert.equal(readChoice(b), null)
  assert.equal(promptForConsent(b), true)
  syncAnalytics(b)
  assert.equal(b.tags.size, 0)
  assert(saveChoice(b, false))
  syncAnalytics(b)
  assert.equal(b.tags.size, 0)
  assert(saveChoice(b, true))
  syncAnalytics(b)
  syncAnalytics(b)
  assert.equal(b.tags.size, 1)
  assert.equal(b.tags.get('ks-analytics').src, 'https://www.googletagmanager.com/gtm.js?id=GTM-W2QCD4RM')
  assert.equal(b.dataLayer.length, 3)
  assert.equal(b.dataLayer[0][2].ad_storage, 'denied')
  assert.equal(b.dataLayer[0][2].ad_user_data, 'denied')
  assert.equal(b.dataLayer[0][2].ad_personalization, 'denied')
  assert.equal(b.dataLayer[0][2].analytics_storage, 'granted')
  assert.equal(b.dataLayer[1][1].cookie_domain, 'none')
  assert.equal(b.dataLayer[1][1].allow_google_signals, false)
  assert.equal(b.dataLayer[1][1].allow_ad_personalization_signals, false)
  assert.equal(b.dataLayer[2].event, 'gtm.js')
  const router = {}
  isolatePrivatePages(router, b)
  assert.equal(router.onBeforeRouteChange('/guide'), undefined)
  assert.equal(router.onBeforeRouteChange('/studio'), false)
  assert.equal(router.onBeforePageLoad('/examples/places'), false)
  assert.deepEqual(b.navigation, [origin + '/studio', origin + '/examples/places'])
  b.document.cookie = 'ks_ga_TS25NJHNXS=test'
  assert(saveChoice(b, false))
  syncAnalytics(b)
  assert.equal(b.dataLayer.at(-1)[2].analytics_storage, 'denied')
  assert.match(b.document.cookie, /Max-Age=0/)
  assert.equal(b.navigation.at(-1), 'reload')
})

test('consent regions wait for allow and other regions load until decline', () => {
  for (const name of ['Europe/London', 'Europe/Zurich']) {
    const b = browser('/intro')
    b.Intl = zone(name)
    assert.equal(promptForConsent(b), true, name)
    syncAnalytics(b)
    assert.equal(b.tags.size, 0, name)
    assert(saveChoice(b, true))
    syncAnalytics(b)
    assert.equal(b.tags.size, 1, name)
  }
  const studio = browser('/studio')
  studio.Intl = zone('Europe/Rome')
  assert.equal(promptForConsent(studio), false)
  for (const name of ['Europe/Istanbul', 'Europe/Moscow', 'America/New_York']) {
    const b = browser('/')
    b.Intl = zone(name)
    assert.equal(promptForConsent(b), false, name)
    syncAnalytics(b)
    assert.equal(b.tags.size, 1, name)
    assert.equal(b.dataLayer[0][2].ad_storage, 'denied', name)
    assert.equal(b.dataLayer[0][2].ad_personalization, 'denied', name)
    assert.equal(b.dataLayer[1][1].allow_google_signals, false, name)
    assert(saveChoice(b, false))
    syncAnalytics(b)
    assert.equal(b.dataLayer.at(-1)[2].analytics_storage, 'denied', name)
  }
  for (const path of ['/studio', '/examples/places', '/demos/cmdk']) {
    const b = browser(path)
    b.Intl = zone('America/New_York')
    syncAnalytics(b)
    assert.equal(b.tags.size, 0, path)
    assert.equal(b.dataLayer, undefined, path)
  }
  const missing = browser('/guide')
  assert.equal(promptForConsent(missing), false)
  syncAnalytics(missing)
  assert.equal(missing.tags.size, 1)
  missing.tags.clear()
  missing.dataLayer = undefined
  missing.Intl = { DateTimeFormat() { throw Error('missing') } }
  syncAnalytics(missing)
  assert.equal(missing.tags.size, 1)
})

test('privacy signals block analytics even after allow', () => {
  for (const name of [undefined, 'Europe/Rome', 'America/New_York']) {
    for (const navigator of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) {
      const b = browser('/')
      if (name) b.Intl = zone(name)
      b.navigator = navigator
      assert.equal(grantChoice(b), false, name)
      assert.equal(readChoice(b), null, name)
      assert.equal(promptForConsent(b), false, name)
      syncAnalytics(b)
      assert.equal(b.tags.size, 0, name)
      assert(saveChoice(b, true))
      assert(!analyticsAllowed(b))
      syncAnalytics(b)
      assert.equal(b.tags.size, 0, name)
    }
  }
})

test('declining with read-only storage overrides an old grant without reloading into it', () => {
  const b = browser('/intro')
  b.Intl = zone('America/New_York')
  assert(saveChoice(b, true))
  syncAnalytics(b)
  const original = b.localStorage.setItem
  b.localStorage.setItem = () => { throw Error('Storage is read only') }
  assert.equal(saveChoice(b, false), false)
  syncAnalytics(b)
  assert.equal(readChoice(b), false)
  assert.equal(b.dataLayer.at(-1)[2].analytics_storage, 'denied')
  assert.deepEqual(b.navigation, [])
  b.localStorage.setItem = original
  assert(grantChoice(b))
  assert.equal(readChoice(b), true)
  syncAnalytics(b)
  assert.deepEqual(b.navigation, ['reload'])
})

test('an unreadable saved decline never becomes a fresh visit', () => {
  for (const name of ['America/New_York', 'Europe/Rome', undefined]) {
    const b = browser('/intro')
    b.Intl = zone(name)
    assert(saveChoice(b, false))
    const read = b.localStorage.getItem
    b.localStorage.getItem = () => { throw Error('Storage blocked') }
    assert.equal(readChoice(b), undefined)
    assert.equal(promptForConsent(b), false)
    syncAnalytics(b)
    assert.equal(b.tags.size, 0)
    assert.equal(b.dataLayer, undefined)
    b.localStorage.getItem = read
    assert.equal(readChoice(b), false)
    syncAnalytics(b)
    assert.equal(b.tags.size, 0)
  }
})

test('analytics respects browser signals, expired choices and blocked storage', () => {
  for (const settings of [{globalPrivacyControl: true}, {doNotTrack: '1'}]) {
    const b = browser()
    b.navigator = settings
    saveChoice(b, true)
    assert(!analyticsAllowed(b))
    syncAnalytics(b)
    assert.equal(b.tags.size, 0)
  }
  const b = browser()
  saveChoice(b, true)
  const [key] = b.preferences.keys()
  for (const value of ['not json', '{}', 'null', JSON.stringify({ accepted: false, until: 'invalid' })]) {
    b.preferences.set(key, value)
    assert.equal(readChoice(b), undefined)
    syncAnalytics(b)
    assert.equal(b.tags.size, 0)
  }
  b.preferences.set(key, JSON.stringify({ accepted: true, until: 1 }))
  assert.equal(readChoice(b), null)
  Object.defineProperty(b, 'localStorage', { get() { throw Error('unavailable') } })
  Object.defineProperty(b.document, 'cookie', { get() { throw Error('unavailable') } })
  b.Intl = zone('Europe/Rome')
  assert.equal(saveChoice(b, true), false)
  syncAnalytics(b)
  assert.equal(b.tags.size, 0)
  const open = browser()
  Object.defineProperty(open, 'localStorage', { get() { throw Error('unavailable') } })
  Object.defineProperty(open.document, 'cookie', { get() { throw Error('unavailable') } })
  syncAnalytics(open)
  assert.equal(open.tags.size, 0)
  assert.equal(saveChoice(open, false), false)
  syncAnalytics(open)
  assert.equal(readChoice(open), false)
  assert.equal(open.dataLayer, undefined)
  assert.deepEqual(open.navigation, [])
})
