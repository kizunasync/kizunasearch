import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { assertTuning } from './tuning.mjs'
import { writeFile } from 'node:fs/promises'
import { observations } from '../../docs/shared/comparison.mjs'

const origin = 'https://search.kizunasync.com'
const local = 'http://127.0.0.1:64420'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 }, colorScheme: 'light', serviceWorkers: 'block',
})
const analytics = []
const external = []
const failures = []
const page = await context.newPage()
page.setDefaultTimeout(7500)
page.on('pageerror', err => failures.push(err.message))
page.on('console', message => {
  if (/hydration.*mismatch/i.test(message.text())) failures.push(message.text())
})
await context.route('**/*', async route => {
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
})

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
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), click('#ks-reject')])
  assert.equal(await page.evaluate(() => window.ksTestTag), undefined)
  assert.equal(analytics.length, 2)
  console.log('Consent, private routes and withdrawal passed')

  await go('/')
  await accessibility('home-light')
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
    assert.equal(bands.length, 5)
    assert(bands.every(band => band.full && band.border === '1px'))
    assert.match(bands.at(-3).title, /What should your users be able to find/)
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
  await selectQuery('wispeker')
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wi', 'Spe', 'ker'])
  const fragmentToggle = page.getByRole('switch', { name: 'Match partial words in KizunaSearch' })
  const totals = () => page.locator('.sample-head span').allTextContents()
  assert.equal(await fragmentToggle.isChecked(), true)
  await capture('.ks-compare .experiment', 'home-compare')
  await fragmentToggle.click()
  assert.deepEqual(await totals(), ['0 matches', '0 matches'])
  await selectQuery('headpones')
  assert.deepEqual(await totals(), ['0 matches', '4 matches'])
  assert.equal(await page.locator('.sample-name mark').count(), 0)
  await fragmentToggle.click()
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Headp', 'ones'])
  await click('.more-queries')
  assert.equal(await page.locator('.query-bar [aria-pressed]').count(), 24)
  await selectQuery('wir less')
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wir', 'less'])
  const matchCount = hits => hits.length + (hits.length === 1 ? ' match' : ' matches')
  for (const enabled of [true, false]) {
    if (await fragmentToggle.isChecked() !== enabled) await fragmentToggle.click()
    for (const item of observations) {
      await selectQuery(item.q)
      assert.deepEqual(await totals(), [matchCount(item.basic), matchCount(enabled ? item.sdk : item.standard)], item.q)
    }
  }
  await assertTuning(page)
  await click('.more-queries')
  assert.equal(await page.locator('.query-bar [aria-pressed]').count(), 6)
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
  assert.equal(await rows.count(), 24)
  await assertTuning(page)
  assert.deepEqual(await firstFeatures(), ['columns', 'index', 'weights'])
  await selectQuery('wireless -headphones')
  assert.deepEqual(await totals(), ['2 matches', '6 matches'])
  await selectQuery('headph')
  assert((await page.locator('.ks-compare .explanation').textContent()).includes('headph:*'))
  await capture('.ks-compare .experiment', 'compare-dark')
  await accessibility('compare-dark')
  await click('ks-appearance button[aria-expanded]')
  await page.getByRole('menuitemradio', { name: 'Light' }).click()
  await go('/compare')
  assert.equal(await rows.count(), 24)
  await selectQuery('wire hdpones')
  assert.deepEqual(await page.locator('.sample-name mark').allTextContents(), ['Wire', 'H', 'dp', 'ones'])
  await page.locator('.compare-tabs').getByRole('button', { name: 'Matching' }).click()
  assert.equal(await rows.count(), 8)
  const fragment = page.locator('[data-feature="fragments"] button')
  await fragment.focus()
  await page.keyboard.press('Enter')
  assert(await page.locator('#note-fragments').isVisible())
  assert.equal(await page.locator('#note-fragments a').count(), 2)
  await capture('#note-fragments', 'compare-matrix')
  await accessibility('compare-light')
  await click('.matrix-end button')
  assert.equal(await rows.count(), 24)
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
  const guideLink = page.getByRole('dialog').getByRole('link', { name: 'React guide' })
  assert.equal(await guideLink.getAttribute('href'), '/examples/cmdk')
  for (const term of ['headpones', 'vinyl', 'guitar']) {
    await input.press('ArrowDown')
    await page.getByRole('button', { name: 'Try “' + term + '”' }).press('Enter')
    assert.equal(await input.inputValue(), term)
    await page.locator('.response-time').waitFor()
    await page.locator('.input-bar button').press('Enter')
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
  console.log('Linked map and result hover, Studio import and column editor passed')

  await page.setViewportSize({ width: 390, height: 844 })
  for (const route of ['/', '/compare', '/faq', '/studio', '/intro', '/clients/swift', '/examples/places', '/examples/cmdk', '/demos/cmdk']) {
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
      const excess = await page.locator('.ks-compare').evaluate(node => node.scrollWidth - node.clientWidth)
      assert(excess <= 2, path + ' matrix overflow at ' + width)
      if (width <= 390 && path === '/compare') {
        await click('.more-queries')
        await selectQuery('headphones OR speaker')
        assert.deepEqual(await totals(), ['12 matches', '12 matches'])
        await click('.more-queries')
      }
      if (width === 390 && path === '/compare') {
        await capture('.ks-compare .experiment', 'mobile-query')
        await capture('[data-feature="index"]', 'mobile-matrix')
      }
    }
  }
  assert.deepEqual(Object.values(audit).flat(), [], 'Found accessibility violations')
  assert.deepEqual(external, [])
  assert.deepEqual(failures, [])
  assert.equal(analytics.length, 2)
  console.log('Mobile overflow and external request checks passed')
} finally {
  if (process.env.KS_SHOTS) await writeFile(process.env.KS_SHOTS + '/axe.json', JSON.stringify(audit, null, 2))
  if (failures.length || external.length) console.log({ failures, external })
  await browser.close()
}
