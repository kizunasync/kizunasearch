import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { writeFile } from 'node:fs/promises'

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

try {
  await go('/')
  await page.locator('.cookie-choice').waitFor()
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
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
  await page.waitForFunction(() => !document.documentElement.classList.contains('changing-appearance'))
  await shot('home-dark')
  await accessibility('home-dark')
  await click('ks-appearance button[aria-expanded]')
  await page.getByRole('menuitemradio', { name: 'Light' }).click()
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

  await go('/examples/cmdk')
  assert.equal(await page.locator('.catalog-list li').count(), 128)
  await page.getByLabel('Filter demo products').fill('Headphones')
  await page.waitForFunction(() => document.querySelectorAll('.catalog-list li').length === 4)
  await go('/demos/cmdk')
  assert.equal(await page.locator('.inventory li').count(), 128)
  const input = page.locator('[cmdk-input]')
  await input.waitFor()
  await page.waitForFunction(() => document.querySelectorAll('[cmdk-item]').length === 128)
  await input.fill('wispeker')
  await page.locator('.response-time').waitFor()
  assert.match(await page.locator('.response-time').textContent(), /\d+ ms/)
  assert.match(await page.locator('[cmdk-item]').first().textContent(), /Wireless Speaker/)
  await shot('command-palette')
  await accessibility('cmdk')
  await page.keyboard.press('Escape')
  await click('.inventory li button')
  assert.equal(await page.locator('h1').textContent(), 'Wireless Headphones')
  console.log('Both catalogs, command palette, response timer and result selection passed')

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
  for (const route of ['/', '/studio', '/intro', '/clients/swift', '/examples/places', '/examples/cmdk', '/demos/cmdk']) {
    await go(route)
    await shot('mobile-' + (route.slice(1).replaceAll('/', '-') || 'home'))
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
