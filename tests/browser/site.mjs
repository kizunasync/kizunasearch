import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { assertTuning } from './tuning.mjs'
import { writeFile } from 'node:fs/promises'
import { features, groups, observations, overview } from '../../docs/shared/comparison.mjs'

const origin = 'https://search.kizunasync.com'
const local = 'http://127.0.0.1:64420'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 }, colorScheme: 'light', serviceWorkers: 'block',
  timezoneId: 'Europe/Rome',
})
const analytics = []
const external = []
const failures = []
function clearPrivacySignals() {
  Object.defineProperty(navigator, 'globalPrivacyControl', { value: false })
  Object.defineProperty(navigator, 'doNotTrack', { value: null })
}
const page = await context.newPage()
await page.addInitScript(clearPrivacySignals)
page.setDefaultTimeout(7500)
page.on('pageerror', err => failures.push(err.message))
page.on('console', message => {
  if (/hydration.*mismatch/i.test(message.text())) failures.push(message.text())
})
async function routePreview(route) {
  const url = new URL(route.request().url())
  if (url.origin === origin) {
    const response = await route.fetch({ url: local + url.pathname + url.search })
    return route.fulfill({ response })
  }
  if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtm.js') {
    analytics.push(url.searchParams.get('id'))
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.ksTestTag = true' })
  }
  external.push(url.origin)
  return route.abort()
}
await context.route('**/*', routePreview)

async function checkDefaultAnalytics() {
  const before = analytics.length
  const other = await browser.newContext({ timezoneId: 'America/New_York', serviceWorkers: 'block' })
  try {
    await other.route('**/*', routePreview)
    const visit = await other.newPage()
    visit.setDefaultTimeout(7500)
    visit.on('pageerror', err => failures.push(err.message))
    await visit.addInitScript(clearPrivacySignals)
    await visit.goto(origin + '/privacy', { waitUntil: 'networkidle' })
    assert.equal(analytics.length, before + 1)
    assert.equal(await visit.locator('.cookie-choice').count(), 0)
    await visit.getByRole('button', { name: 'Cookie settings' }).click()
    await visit.locator('.cookie-choice').getByText(/Analytics is on by default/).waitFor()
    await Promise.all([visit.waitForNavigation({ waitUntil: 'networkidle' }), visit.locator('#ks-reject').click()])
    assert.equal(await visit.locator('#ks-analytics').count(), 0)
    assert.equal(analytics.length, before + 1)
    await visit.addInitScript(() => {
      const read = Storage.prototype.getItem
      Storage.prototype.getItem = function (key) {
        if (key === 'kizunasearch:analytics:v1') throw new DOMException('Storage blocked', 'SecurityError')
        return read.call(this, key)
      }
    })
    await visit.reload({ waitUntil: 'networkidle' })
    await visit.getByRole('button', { name: 'Cookie settings' }).click()
    await visit.locator('.cookie-choice').getByText(/couldn’t read your cookie settings/).waitFor()
    assert.equal(await visit.locator('#ks-analytics').count(), 0)
    assert.equal(analytics.length, before + 1)
  } finally {
    await other.unrouteAll({ behavior: 'wait' })
    await other.close()
  }
}

const go = async route => {
  await page.goto(origin + route, { waitUntil: 'networkidle' })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false, route + ' overflows')
}
const click = selector => page.locator(selector).first().click()
const shot = async name => {
  if (process.env.KS_SHOTS) {
    await page.screenshot({ path: process.env.KS_SHOTS + '/' + name + '.jpg', type: 'jpeg', quality: 90 })
  }
}
const audit = {}
async function accessibility(name) {
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  audit[name] = scan.violations.map(v => ({
    id: v.id, help: v.help, nodes: v.nodes.map(n => [n.target, n.failureSummary]),
  }))
  console.log('Accessibility', name, audit[name].map(item => item.id + '(' + item.nodes.length + ')').join(' ') || 'passed')
}

async function checkPaletteFooter() {
  await page.locator('[cmdk-input]').fill('wispeker')
  await page.locator('.response-time').waitFor()
  for (const width of [320, 375, 521]) {
    await page.setViewportSize({ width, height: 640 })
    const fits = await page.locator('[cmdk-dialog] footer').evaluate(node => {
      const area = node.getBoundingClientRect()
      const controls = [node.querySelector('.try'), node.querySelector('.response-time'), node.querySelector('a')]
      return area.bottom <= innerHeight && controls.every(el => {
        const rect = el.getBoundingClientRect()
        return rect.width > 0 && rect.left >= area.left && rect.right <= area.right
      })
    })
    assert(fits, 'Palette controls clipped at ' + width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
}

try {
  const privatePage = await context.newPage()
  await privatePage.addInitScript(() =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }))
  await privatePage.goto(origin + '/', { waitUntil: 'networkidle' })
  assert.equal(await privatePage.locator('.cookie-choice, #ks-analytics').count(), 0)
  assert.equal(analytics.length, 0)
  await privatePage.close()

  await go('/')
  await page.locator('.cookie-choice').waitFor()
  const contact = '.legal-links a[href="mailto:team@smartsquad.io"]'
  assert.equal(await page.locator(contact).count(), 1)
  assert(await page.locator(contact).isVisible())
  assert.equal(analytics.length, 0)
  await shot('home-consent')
  await click('#ks-reject')
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await page.locator('.cookie-choice').count(), 0)
  assert.equal(analytics.length, 0)
  await click('.legal-links button')
  await page.getByRole('button', { name: 'Allow analytics', exact: true }).click()
  await page.waitForFunction(() => window.ksTestTag)
  assert.deepEqual(analytics, ['GTM-W2QCD4RM'])
  await click('header a[href="/studio"]')
  await page.locator('.studio-shell').waitFor()
  assert.equal(await page.evaluate(() => window.ksTestTag), undefined)
  await go('/examples/places')
  await go('/guide?client=supabase')
  await go('/demos/cmdk')
  assert.equal(analytics.length, 1)
  await go('/privacy')
  assert.equal(analytics.length, 2)
  await click('.legal-links button')
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function () {
      Storage.prototype.setItem = write
      throw new DOMException('Storage is read only', 'QuotaExceededError')
    }
  })
  await click('#ks-reject')
  await page.getByRole('alert').filter({ hasText: 'Analytics is off on this page' }).waitFor()
  assert.equal(await page.evaluate(() => window.dataLayer.at(-1)[2].analytics_storage), 'denied')
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), click('#ks-reject')])
  assert.equal(await page.evaluate(() => window.ksTestTag), undefined)
  assert.equal(analytics.length, 2)
  await checkDefaultAnalytics()
  console.log('Consent, regional defaults, private routes and withdrawal passed')

  await go('/setup/schema')
  const scripts = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.endsWith('.js')).map(entry => new URL(entry.name).pathname))
  assert(scripts.length > 0)
  assert(!scripts.some(name => /\/(?:QuickExamples|FullExamples|SearchComparison|HomeExamples|Studio)\./.test(name)))
  assert.equal(await page.locator('link[rel="prefetch"]').count(), 0)
  await page.setViewportSize({ width: 320, height: 740 })
  const brand = page.locator('.VPNavBarTitle .title span')
  assert(await brand.evaluate(label => label.scrollWidth <= label.clientWidth + 1))
  const header = page.locator('header.VPNav')
  await header.getByRole('button', { name: 'Menu', exact: true }).click()
  const star = header.getByRole('link', { name: 'Star on GitHub' })
  await star.waitFor()
  assert.equal(await star.getAttribute('href'), 'https://github.com/kizunasync/kizunasearch')
  await page.setViewportSize({ width: 1440, height: 900 })
  console.log('Guide assets and small-screen navigation passed')

  await go('/')
  await accessibility('home-light')
  const demo = page.locator('.panel')
  const shortQueries = [['s', 64, ['s','s','s']], ['es', 10, ['es','es']], ['reless', 3, ['reless']]]
  const tolerance = area => area.getByRole('switch', { name:'Full tolerance', exact:true })
  const marksOf = area => area.locator('mark').allTextContents()
  assert(await tolerance(demo).isChecked())
  for (const [query, count, marks] of shortQueries) {
    await demo.getByLabel('Search the audio catalog').fill(query)
    await demo.locator('.meta').getByText(count + ' results').waitFor()
    assert.deepEqual(await marksOf(demo.locator('.hit').first()),marks)
  }
  await tolerance(demo).press('Space')
  await demo.locator('.empty').waitFor()
  await tolerance(demo).press('Space')
  await demo.getByLabel('Search the audio catalog').fill('headpones')
  await demo.locator('.meta').getByText('4 results').waitFor()
  const cli = page.locator('#cli')
  const mode = name => cli.getByRole('tab', { name, exact: true })
  const runner = name => cli.getByRole('button', { name, exact: true })
  for (const [manager, invocation] of [
    ['pnpm', 'pnpm dlx'], ['yarn', 'yarn dlx'], ['bun', 'bunx'], ['npm', 'npx'],
  ]) {
    await runner(manager).click()
    assert.equal(await cli.locator('#cli-command').textContent(), invocation + ' kizunasearch')
    await mode('Commands').click()
    const command = await cli.locator('#cli-command').textContent()
    assert(command.startsWith(invocation + ' kizunasearch plan'))
    assert(command.includes('--fragments') && command.endsWith('--out search.sql'))
    assert.doesNotMatch(command, /Preview|Access|Output/)
    await mode('Interactive').click()
  }
  await mode('Interactive').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await mode('Commands').getAttribute('aria-selected'), 'true')
  await cli.locator('.show').click()
  const sql = cli.locator('[aria-label="Generated migration"]')
  await sql.waitFor()
  assert.match(await sql.textContent(), /security invoker/i)
  await cli.locator('.show').click()
  await mode('AI').click()
  assert.match(await cli.locator('.prompt').textContent(), /kizunasearch/i)
  await mode('Interactive').click()
  console.log('CLI launchers, migration SQL, keyboard navigation and setup prompt passed')
  const checkSections = async () => {
    const bands = await page.locator('main > .home-band').evaluateAll(sections => sections.map(band => ({
      full: band.getBoundingClientRect().width === document.documentElement.clientWidth,
      border: getComputedStyle(band).borderTopWidth,
      title: band.querySelector('h2')?.textContent.trim(),
    })))
    assert.equal(bands.length, 4)
    assert(bands.every(band => band.full && band.border === '1px'))
    assert.equal(await page.locator('#use-cases').count(), 0)
    assert.equal(bands.at(-2).title, 'When is Supabase search enough?')
    assert.equal(bands.at(-1).title, 'FAQ')
  }
  await checkSections()
  const rows = page.locator('.ks-compare [data-feature]')
  const selectQuery = q => page.locator('.query-bar').getByRole('button', { name: q, exact: true }).click()
  const capture = async (target, name) => {
    await page.locator(target).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await shot(name)
  }
  const firstFeatures = () => rows.evaluateAll(items => items.slice(0, 3).map(item => item.dataset.feature))
  assert.equal(await rows.count(), 0)
  assert.equal(await page.locator('.compare-tabs, .compare-legend, .ks-compare table').count(), 0)
  assert.equal(await page.locator('.ks-compare .tuning').count(), 0)
  const settingsLink = page.getByRole('link', { name: 'Explore KizunaSearch settings' })
  assert.equal(await settingsLink.getAttribute('href'), '/compare#kizunasearch-settings')
  const fullToggle = tolerance(page.locator('.ks-compare'))
  assert(await fullToggle.isChecked())
  for (const [query,count,marks] of shortQueries) {
    await selectQuery(query)
    assert.equal(await page.locator('.sdk .sample-head span').innerText(), count + ' matches')
    assert.deepEqual(await marksOf(page.locator('.sdk .sample-name')),marks)
  }
  await selectQuery('wispeker')
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wi', 'Spe', 'ker'])
  const fragmentToggle = page.getByRole('switch', { name: 'Match partial words in KizunaSearch' })
  const totals = () => page.locator('.sample-head span').allTextContents()
  assert.equal(await fragmentToggle.isChecked(), true)
  await capture('.ks-compare .experiment', 'home-compare')
  await fullToggle.click()
  await fragmentToggle.click()
  assert.deepEqual(await totals(), ['0 matches', '0 matches'])
  await selectQuery('headpones')
  assert.deepEqual(await totals(), ['0 matches', '4 matches'])
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Headphones'])
  await fragmentToggle.click()
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Headphones'])
  await click('.more-queries')
  assert.equal(await page.locator('.query-bar [aria-pressed]').count(), observations.length)
  await selectQuery('wir less')
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wir', 'less'])
  const matchCount = n => n + (n === 1 ? ' match' : ' matches')
  for (const [full, partial, key] of [
    [false, true, 'off'], [false, false, 'offWithout'], [true, false, 'fullWithout'], [true, true, 'full'],
  ]) {
    if (await fullToggle.isChecked() !== full) await fullToggle.click()
    if (await fragmentToggle.isChecked() !== partial) await fragmentToggle.click()
    for (const item of observations) {
      await selectQuery(item.q)
      assert.deepEqual(await totals(), [matchCount(item.basic.length), matchCount(item[key].total)], item.q + ' ' + key)
      assert.deepEqual(await page.locator('.missing code').allTextContents(), item[key].missing ?? [])
      if (!full && ['s', 'headph', 'headphone'].includes(item.q)) {
        assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), [item.q[0].toUpperCase() + item.q.slice(1)])
      }
      if (item.q === 'wire hdpones' && full && !partial) {
        assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wire'])
        assert.match(await page.locator('.explanation').innerText(), /drops hdpones.*Wireless Speaker and Wireless Earbuds/)
      }
    }
  }
  await click('.more-queries')
  assert.equal(await page.locator('.query-bar [aria-pressed]').count(), 9)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
  await page.waitForFunction(() => !document.documentElement.classList.contains('changing-appearance'))
  await shot('home-dark')
  await accessibility('home-dark')
  const faq = page.locator('.faq-card')
  assert.equal(await faq.count(), 6)
  assert.equal(await page.locator('.faq-card[open]').count(), 0)
  await faq.first().locator('summary').focus()
  await page.keyboard.press('Enter')
  assert(await faq.first().locator('p a').isVisible())
  await capture('.home-faq', 'faq-dark')
  await capture('.compare-home', 'comparison-cta')
  await accessibility('faq-expanded')
  await page.getByRole('link', { name: 'Check the complete comparison' }).click()
  await page.waitForURL(origin + '/compare')
  await page.locator('#compare-features').waitFor()
  assert.equal(await page.locator('#compare-search-results ~ .ks-compare:has(.experiment) ~ #compare-features + p + .ks-compare .matrix').count(), 1)
  assert.equal(await rows.count(), features.length)
  await assertTuning(page)
  assert.deepEqual(await firstFeatures(), ['columns', 'index', 'weights'])
  await selectQuery('wireless -headphones')
  assert.deepEqual(await totals(), ['2 matches', '2 matches'])
  await fullToggle.click()
  assert.deepEqual(await totals(), ['2 matches', '2 matches'])
  await selectQuery('headph')
  assert((await page.locator('.ks-compare .explanation').textContent()).includes('prefix'))
  await capture('.ks-compare .experiment', 'compare-dark')
  await accessibility('compare-dark')
  await click('ks-appearance button[aria-expanded]')
  await page.getByRole('menuitemradio', { name: 'Light' }).click()
  await go('/compare')
  assert.equal(await rows.count(), features.length)
  await selectQuery('wire hdpones')
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wire', 'H', 'dp', 'ones'])
  const tabs = page.getByRole('group', { name: 'Filter comparison rows' })
  const findFeature = page.getByRole('searchbox', { name: 'Find a feature or setting' })
  await tabs.getByRole('button', { name: 'Key differences' }).click()
  assert.equal(await rows.count(), overview.length)
  await tabs.getByRole('button', { name: 'Custom matching' }).click()
  const bySetting = features.filter(feature => feature.example)
  assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.dataset.feature)), bySetting.map(f => f.id))
  await findFeature.fill('min_len_two_typos')
  assert.deepEqual(await firstFeatures(), ['lengths'])
  await page.locator('[data-feature="lengths"] button').click()
  const settings = await page.locator('#note-lengths code').allTextContents()
  assert.deepEqual(settings.map(value => JSON.parse(value)), [
    { min_len_one_typo: 4, min_len_two_typos: 7 }, { min_len_one_typo: 5, min_len_two_typos: 8 },
  ])
  await findFeature.fill('no_such_setting')
  assert.equal(await rows.count(), 0)
  await click('.matrix-end button')
  assert.equal(await findFeature.inputValue(), '')
  await tabs.getByRole('combobox', { name: 'Feature category' }).selectOption({ label: 'Matching' })
  assert.equal(await rows.count(), groups.find(group => group.label === 'Matching').rows.length)
  const fragment = page.locator('[data-feature="fragments"] button')
  await fragment.focus()
  await page.keyboard.press('Enter')
  assert(await page.locator('#note-fragments').isVisible())
  assert.equal(await page.locator('#note-fragments a').count(), 2)
  await capture('#note-fragments', 'compare-matrix')
  await accessibility('compare-light')
  await click('.matrix-end button')
  assert.equal(await rows.count(), features.length)
  assert.equal(await page.locator('.more-info:visible').count(), 0)
  assert.equal(await page.locator('.ks-compare .matrix-end').count(), 0)
  console.log('Recorded results, highlights, feature filters, keyboard controls and comparison notes passed')
  await go('/#can-an-agent-configure-search')
  await page.locator('.faq-card[open] [href="/agents/start"]').waitFor()
  await click('.faq-more')
  await page.waitForURL(origin + '/faq')
  await page.locator('#setup-and-costs').waitFor()
  assert.equal(await page.locator('.vp-doc h3').count(), 27)
  await accessibility('faq')
  console.log('Full-width sections, FAQ deep link, keyboard and full guide passed')
  await go('/clients/kotlin')
  assert.match(await page.locator('.frameworks .caption').first().textContent(), /Use the SDK with your Supabase client/)
  const maven = await page.locator('.vp-doc a[href^="https://central.sonatype.com/artifact/com.kizunasync/kizunasearch/"]').getAttribute('href')
  const kotlinVersion = new URL(maven).pathname.split('/').at(-1)
  assert((await page.locator('.vp-doc').innerText()).includes('implementation("com.kizunasync:kizunasearch:' + kotlinVersion + '")'))
  await go('/clients/dart')
  assert.match(await page.locator('.frameworks .caption').first().textContent(), /Supabase RPC today/)
  await go('/clients/react')
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), false)
  assert.equal(await page.locator('.client-setup details[open]').count(), 0)
  assert((await page.locator('.clients [aria-selected=true]').first().textContent()).includes('KizunaSearch SDK'))
  await accessibility('react')
  await page.keyboard.press('Control+k')
  const box = page.locator('.VPLocalSearchBox input')
  await box.fill('vu')
  await page.locator('.VPLocalSearchBox a[href*="/clients/vue"]').first().waitFor()
  await page.keyboard.press('Enter')
  await page.waitForURL(/clients\/vue/)
  console.log('System and explicit theme, SDK default, collapsed setup and documentation search passed')

  const staticView = await browser.newContext({
    javaScriptEnabled: false, viewport: { width: 375, height: 812 }, serviceWorkers: 'block',
  })
  try {
    const preview = await staticView.newPage()
    preview.setDefaultTimeout(7500)
    await preview.goto(local + '/')
    assert.equal(await preview.locator(contact).count(), 1)
    assert(await preview.locator(contact).isVisible())
    await preview.goto(local + '/demos/cmdk')
    const labels = await preview.locator('.inventory .product-label').allTextContents()
    assert.equal(labels.length, 128)
    assert(labels.some(label => label.includes('Wireless Headphones')))
    assert(!labels.some(label => label.includes('Prototype') || label.includes('Unreleased')))
    assert(await preview.locator('noscript p').isVisible())
    assert(await preview.locator('nav a[href="/examples/cmdk"]').isVisible())
    assert.equal(await preview.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    if (process.env.KS_SHOTS) await preview.screenshot({ path: process.env.KS_SHOTS + '/static-catalog.jpg' })
    await preview.goto(local + '/studio')
    assert.equal(await preview.locator('.studio-shell button, .studio-shell input, .studio-shell textarea').count(), 0)
    assert(await preview.locator('.studio-fallback a[href="/setup/cli"]').isVisible())
    assert.equal(await preview.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    if (process.env.KS_SHOTS) await preview.screenshot({ path: process.env.KS_SHOTS + '/static-studio.jpg' })
    for (const [path, expected] of [['/privacy', 2], ['/terms', 1]]) {
      const link = preview.locator('.studio-fallback footer a[href="' + path + '"]')
      assert(await link.isVisible())
      await link.click()
      await preview.waitForURL(local + path)
      const addresses = preview.locator('a[href="mailto:team@smartsquad.io"]')
      assert.equal(await addresses.count(), expected)
      for (const address of await addresses.all()) assert(await address.isVisible())
      await preview.goBack()
    }
    const index = await fetch(local + '/docs/index.json', { signal: AbortSignal.timeout(7500) })
    assert.equal(index.status, 200)
    const { version } = await index.json()
    const spec = 'kizunasearch@' + version
    for (const [path, command] of [
      ['/agents/mcp', spec],
      ['/reference/cli', 'npx ' + spec + ' --version'],
    ]) {
      await preview.goto(local + path)
      assert((await preview.locator('code').allTextContents()).includes(command), path)
      assert.equal(await preview.locator('a[href^="/cdn-cgi/l/email-protection"]').count(), 0)
    }
    console.log('Public products, CLI instructions and legal contacts work with scripting disabled')
  } finally {
    await staticView.close()
  }
  await go('/examples/playground')
  const catalog = page.locator('#catalog')
  assert(await tolerance(catalog).isChecked())
  await catalog.getByLabel('Search products').fill('es')
  await catalog.getByText('10 results').waitFor()
  assert.deepEqual(await marksOf(catalog.locator('.product').first()),['es','es'])
  await catalog.getByRole('button', {name:'Next'}).click()
  await catalog.getByText('Page 2').waitFor()
  await tolerance(catalog).press('Space')
  await catalog.getByText('0 results').waitFor()
  await catalog.locator('.share').click()
  assert.equal(new URL(page.url()).searchParams.get('full'),'false')
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await tolerance(catalog).isChecked(),false)
  await tolerance(catalog).click()
  await catalog.getByText('10 results').waitFor()
  assert(await catalog.getByRole('button',{name:'Previous'}).isDisabled())
  await go('/examples/cmdk')
  assert.equal(await page.locator('.catalog-list li').count(), 128)
  await page.getByLabel('Filter demo products').fill('Headphones')
  await page.waitForFunction(() => document.querySelectorAll('.catalog-list li').length === 4)
  await go('/demos/cmdk')
  assert.equal(await page.locator('.inventory li').count(), 128)
  const input = page.locator('[cmdk-input]')
  await input.waitFor()
  const fullCatalog = () => page.waitForFunction(() => document.querySelectorAll('[cmdk-item]').length === 128)
  await fullCatalog()
  const paletteToggle = tolerance(page.getByRole('dialog'))
  assert.equal(await paletteToggle.getAttribute('aria-checked'),'true')
  for (const [query,,marks] of shortQueries) {
    await input.fill(query)
    await page.waitForFunction(expected => JSON.stringify(Array.from(document.querySelector('[cmdk-item]')?.querySelectorAll('mark') ?? [], el => el.textContent)) === JSON.stringify(expected),marks)
  }
  await paletteToggle.press('Enter')
  await page.getByText(/No products found/).waitFor()
  await paletteToggle.press('Space')
  await page.locator('[cmdk-item] mark').first().waitFor()
  await input.fill('')
  await fullCatalog()
  const guideLink = page.getByRole('dialog').getByRole('link', { name: 'React guide' })
  assert.equal(await guideLink.getAttribute('href'), '/examples/cmdk')
  for (const term of ['headpones', 'vinyl', 'guitar']) {
    await input.press('ArrowDown')
    await page.getByRole('button', { name: 'Try “' + term + '”' }).press('Enter')
    assert.equal(await input.inputValue(), term)
    await page.locator('.response-time').waitFor()
    await page.getByRole('button',{name:'Esc — Close search'}).press('Enter')
    await input.waitFor({ state: 'hidden' })
    assert.equal(await page.locator('h1').textContent(), 'Audio catalog')
    await page.keyboard.press('Control+k')
    await fullCatalog()
  }
  await page.route('**/api/catalog', route => route.fulfill({ status: 403, body: '' }), { times: 1 })
  await input.fill('wispeker')
  await page.getByRole('button', { name: 'Retry' }).press('Enter')
  await page.locator('.response-time').waitFor()
  assert.match(await page.locator('.response-time').textContent(), /\d+ ms/)
  assert.match(await page.locator('[cmdk-item]').first().textContent(), /Wireless Speaker/)
  await shot('command-palette')
  await accessibility('cmdk')
  await input.focus()
  await page.keyboard.press('Shift+Tab')
  assert(await guideLink.evaluate(link => document.activeElement === link))
  await page.keyboard.press('Enter')
  await page.waitForURL(origin + '/examples/cmdk')
  await page.locator('.catalog-list').waitFor()
  await go('/demos/cmdk')
  await fullCatalog()
  await input.press('ArrowDown')
  await input.press('Enter')
  await input.waitFor({ state: 'hidden' })
  assert.equal(await page.locator('h1').textContent(), 'Studio Headphones')
  await page.keyboard.press('Control+k')
  await fullCatalog()
  await page.keyboard.press('Escape')
  await click('.inventory li button')
  assert.equal(await page.locator('h1').textContent(), 'Wireless Headphones')
  console.log('Both catalogs, palette keyboard controls, guide, retry, timer and result selection passed')

  await go('/examples/places')
  const marker = page.locator('.pin[aria-label="Music café"]')
  const row = page.locator('.place-list button').filter({ hasText: 'Music café' })
  await marker.hover()
  await page.locator('.place-list [data-preview]').waitFor()
  assert(await row.evaluate(node => node.hasAttribute('data-preview')))
  await row.hover()
  assert(await marker.evaluate(node => node.hasAttribute('data-preview')))
  await shot('nearby')
  await accessibility('places')
  await go('/studio')
  await page.getByRole('button', { name: 'SQL Editor', exact: true }).click()
  await shot('studio-connect')
  await accessibility('studio')
  await page.getByRole('button', { name: 'Explore a sample project' }).click()
  await page.locator('table').waitFor()
  await shot('studio-columns')
  await accessibility('columns')
  await page.locator('summary').filter({ hasText: 'Matching mode' }).click()
  await page.getByLabel('Enable custom matching').check()
  await accessibility('studio-settings')
  await page.getByRole('button', { name: 'Review SQL' }).click()
  await page.getByRole('region', { name: 'Generated migration SQL' }).waitFor()
  await accessibility('studio-review')
  console.log('Linked map and result hover, Studio import, column editor and migration review passed')

  await page.setViewportSize({ width: 390, height: 844 })
  for (const route of ['/', '/compare', '/faq', '/studio', '/intro', '/clients/swift', '/examples/playground', '/examples/places', '/examples/cmdk', '/demos/cmdk']) {
    await go(route)
    await shot('mobile-' + (route.slice(1).replaceAll('/', '-') || 'home'))
    if (route === '/demos/cmdk') await checkPaletteFooter()
  }
  for (const width of [320, 390, 768, 960, 1024, 1300]) {
    await page.setViewportSize({ width, height: 844 })
    for (const path of ['/', '/compare']) {
      await go(path)
      if (path === '/') {
        await checkSections()
        if (width === 390) {
          await click('.faq-card summary')
          await capture('.home-faq', 'mobile-faq-section')
        }
      }
      const excess = await page.locator('.ks-compare').evaluateAll(nodes => Math.max(...nodes.map(node => node.scrollWidth - node.clientWidth)))
      assert(excess <= 2, path + ' matrix overflow at ' + width)
      if (width <= 390 && path === '/compare') {
        await click('.more-queries')
        await selectQuery('headphones OR speaker')
        assert.deepEqual(await totals(), ['12 matches', '4 matches'])
        await fullToggle.click()
        assert.deepEqual(await totals(), ['12 matches', '4 matches'])
        await click('.more-queries')
      }
      if (width === 390 && path === '/compare') {
        await capture('.ks-compare .experiment', 'mobile-query')
        await capture('[data-feature="index"]', 'mobile-matrix')
        await findFeature.fill('full_tolerance')
        await page.locator('[data-feature="full-tolerance"] button').click()
        assert(await page.locator('#note-full-tolerance').isVisible())
        assert(await page.locator('.matrix').evaluate(node => node.scrollWidth <= node.clientWidth + 1))
      }
    }
  }
  assert.deepEqual(Object.values(audit).flat(), [], 'Found accessibility violations')
  assert.deepEqual(external, [])
  assert.deepEqual(failures, [])
  assert.equal(analytics.length, 3)
  console.log('Mobile overflow and external request checks passed')
} finally {
  if (process.env.KS_SHOTS) await writeFile(process.env.KS_SHOTS + '/axe.json', JSON.stringify(audit, null, 2))
  if (failures.length || external.length) console.log({ failures, external })
  await context.unrouteAll({ behavior: 'wait' })
  await browser.close()
}
