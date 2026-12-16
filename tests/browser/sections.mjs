import assert from 'node:assert/strict'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { assertTuning, assertStudio } from './tuning.mjs'
import { bridge } from '../../packages/cli/bridge.mjs'

const dist = process.argv[2]
const origin = 'http://127.0.0.1:64420'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
const reader = bridge({ port: 35200 + process.pid % 12000 })
const errors = []

async function checkSections(width) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: 'block' })
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  if (dist) {
    // CI builds static files in a staging directory. The examples can use their recorded data.
    await page.route(origin + '/**', route => {
      const path = new URL(route.request().url()).pathname
      if (path.startsWith('/api/')) return route.abort()
      const file = path === '/' ? '/index.html' : extname(path) ? path : path + '.html'
      return route.fulfill({ path: join(dist, file) })
    })
  }
  const go = path => page.goto(origin + path, { waitUntil: 'networkidle' })
  const hash = id => page.waitForFunction(id => location.hash === (id ? '#' + id : ''), id)
  async function scroll(id) {
    await page.locator('#' + id).evaluate(el => el.scrollIntoView({ block: 'start' }))
    await hash(id)
  }
  async function landed(id) {
    await hash(id)
    await page.waitForFunction(id => {
      const el = document.getElementById(id)
      if (!el || location.hash !== '#' + id) return false
      const target = el.getBoundingClientRect()
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop)
      const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 1
      return target.top >= margin - 2 && target.top < innerHeight && (target.top <= margin + 4 || bottom)
    }, id)
  }
  const length = () => page.evaluate(() => history.length)
  await go('/?pm=pnpm')
  const gap = await page.locator('header nav').evaluate(nav =>
    nav.querySelector('.links').getBoundingClientRect().left - nav.querySelector('.brand').getBoundingClientRect().right)
  assert(gap >= 6, 'The brand and the first link need space at ' + width)
  const initial = await length()
  for (const id of ['how-it-works', 'cli', 'example', 'cmdk', 'nearby', 'use-cases', 'compare', 'faq']) {
    await scroll(id)
    await landed(id)
  }
  await page.evaluate(() => scrollTo(0, 0))
  await hash('')
  assert.equal(page.url(), origin + '/?pm=pnpm')
  assert.equal(await length(), initial)

  if (width >= 1280) {
    await scroll('cmdk')
    await page.locator('.bar nav').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
    await landed('cmdk')
    await page.locator('header a[href="#cli"]').click()
    await landed('cli')
    assert.equal(page.url(), origin + '/?pm=pnpm#cli')
    assert.equal(await length(), initial + 1)
    await page.goBack()
    await landed('cmdk')
    await page.goForward()
    await landed('cli')
    await page.locator('#cli .cli-intro a').click()
    await page.waitForURL(origin + '/setup/cli')
    await scroll('_1-start-the-cli')
    await page.goBack()
    await landed('cli')
  }

  const question = 'do-i-need-another-search-server'
  const answer = page.locator('.faq-card').first()
  await answer.evaluate(el => el.scrollIntoView({ block: 'center' }))
  await answer.locator('summary').click()
  await hash(question)
  await page.mouse.wheel(0, 24)
  await page.waitForFunction(() => document.querySelector('.faq-card').open)
  await page.reload({ waitUntil: 'networkidle' })
  await landed(question)
  assert(await answer.locator('p').isVisible())
  await answer.locator('summary').click()
  await hash('faq')

  await go('/clients/react?client=supabase')
  const before = await length()
  await scroll('_2-choose-how-to-call-search')
  await scroll('run-your-first-query')
  assert.equal(page.url(), origin + '/clients/react?client=supabase#run-your-first-query')
  assert.equal(await length(), before)
  await page.reload({ waitUntil: 'networkidle' })
  await landed('run-your-first-query')
  assert.equal(await page.locator('[data-client="supabase"]').first().getAttribute('aria-selected'), 'true')
  await scroll('_4-test-the-integration')
  await go('/examples/places?mode=lexical#map')
  await landed('map')
  await scroll('what-changed-the-order')
  assert.equal(new URL(page.url()).search, '?mode=lexical')
  await go('/examples/playground?q=wispeker#catalog')
  await landed('catalog')
  assert.equal(await page.locator('.catalog input[type=text]').inputValue(), 'wispeker')

  // Reducing five rows to one moves the heading after the catalog up the page.
  await page.route('**/api/catalog', async route => {
    await new Promise(resolve => setTimeout(resolve, 450))
    await route.abort()
  })
  await go('/examples/playground?q=wispeker&pm=npm#try-these-queries')
  await page.locator('.catalog .stats').getByText('1 result', { exact: true }).waitFor()
  await landed('try-these-queries')
  await scroll('catalog')
  await landed('catalog')
  await go('/faq#how-do-i-change-or-remove-search-later')
  await landed('how-do-i-change-or-remove-search-later')

  await go('/compare')
  await assertTuning(page)
  await go('/studio')
  await assertStudio(page)
  await page.goto(reader.origin + '/clients/react', { waitUntil: 'networkidle' })
  await scroll('run-your-first-query')
  await page.reload({ waitUntil: 'networkidle' })
  await landed('run-your-first-query')
  await page.close()
  console.log('Section links, refresh, query state and the offline reader passed at ' + width + 'px')
}

try {
  await new Promise((resolve, reject) => reader.server.once('error', reject).listen(
    new URL(reader.origin).port, '127.0.0.1', resolve,
  ))
  for (const width of [1440, 1024, 390]) await checkSections(width)
  assert.deepEqual(errors, [])
} finally {
  reader.server.close()
  await browser.close()
}
