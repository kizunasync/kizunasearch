import assert from 'node:assert/strict'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { assertTuning, assertStudio, assertReviewBlockers, assertInstalledMatching } from './tuning.mjs'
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
      if (path.startsWith('/api/')) {
        if (width === 390) return route.abort()
        return route.fulfill({ status: width === 1440 ? 404 : 405 })
      }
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
  if (dist && width === 1440) {
    async function followWhileLoading(chunk, id, visit, { cancel = false } = {}) {
      const pattern = '**/assets/chunks/' + chunk + '.*.js'
      const gate = Promise.withResolvers()
      await page.route(pattern, async route => {
        await gate.promise
        await route.fallback()
      }, { times: 1 })
      try {
        await Promise.all([page.waitForRequest(pattern), visit()])
        await hash(id)
        assert.equal(await page.locator('#' + id).count(), 0)
        if (cancel) await page.keyboard.press('Home')
      } finally {
        gate.resolve()
      }
      if (cancel) {
        await page.locator('#' + id).waitFor()
        await hash('')
        assert.equal(await page.evaluate(() => scrollY), 0)
      } else await landed(id)
    }
    const openCli = async () => {
      await page.locator('a.title[href="/"]').click()
      await page.locator('header a[href="#cli"]').click()
    }
    await go('/intro')
    await followWhileLoading('HomeExamples', 'cli', openCli, { cancel: true })
    await go('/intro')
    await followWhileLoading('HomeExamples', 'cli', openCli)
    await followWhileLoading('Places', 'map', () => page.locator('a[href="/examples/places#map"]').click())
    await followWhileLoading('ProductDemo', 'catalog', () =>
      page.locator('a[href="/examples/playground"]').first().evaluate(link => {
        link.hash = 'catalog'
        link.click()
      }))
  }
  await go('/?pm=pnpm')
  const nearby = page.locator('.nearby-panel .ranked button').first()
  await nearby.filter({ hasText: 'Jazz club' }).waitFor()
  await page.getByLabel('Café radius').fill('500')
  await nearby.filter({ hasText: 'Music café' }).waitFor()
  const gap = await page.locator('header nav').evaluate(nav =>
    nav.querySelector('.links').getBoundingClientRect().left - nav.querySelector('.brand').getBoundingClientRect().right)
  assert(gap >= 6, 'The brand and the first link need space at ' + width)
  const initial = await length()
  for (const id of ['how-it-works', 'cli', 'example', 'cmdk', 'nearby', 'compare', 'faq']) {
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
    for (let visit = 0; visit < 3; visit++) {
      await page.goBack()
      await landed('cmdk')
      await page.goForward()
      // Allow the previous route's queued scroll to run before checking the final position.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await landed('cli')
    }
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
  // Let layout settle before Chromium restores the old scroll position on page show.
  const icon = Promise.withResolvers()
  await page.route(origin + '/mark.svg', async route => {
    await icon.promise
    await route.fallback()
  }, { times: 1 })
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await landed(question)
  } finally {
    icon.resolve()
  }
  await page.waitForLoadState('networkidle')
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
  await go('/setup/permissions#keep-drafts-out-of-search')
  await landed('apply-a-fixed-filter')
  await page.reload({ waitUntil: 'networkidle' })
  await landed('apply-a-fixed-filter')
  await go('/examples/places?mode=lexical#map')
  await landed('map')
  await scroll('what-changed-the-order')
  assert.equal(new URL(page.url()).search, '?mode=lexical')
  await go('/examples/playground?q=wispeker#catalog')
  await landed('catalog')
  assert.equal(await page.locator('.catalog input[type=text]').inputValue(), 'wispeker')
  await page.locator('.catalog input[type=text]').fill('head phones')
  await page.locator('.catalog .stats').getByText('4 results', { exact: true }).waitFor()
  if (dist) assert.match(await page.locator('.catalog .stats').innerText(), /Offline sample/)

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
  await page.locator('.catalog input[type=text]').fill('s')
  await page.locator('.catalog .stats').getByText('64 results', {exact:true}).waitFor()
  assert.match(await page.locator('.catalog .stats').innerText(),/Offline sample/)
  assert.deepEqual(await page.locator('.catalog .product').first().locator('mark').allTextContents(),['s','s','s'])
  await go('/faq#how-do-i-change-or-remove-search-later')
  await landed('how-do-i-change-or-remove-search-later')

  for (const path of ['/guide', '/search/geo', '/search/pages', '/search/refresh']) {
    await go(path)
    const frames = page.locator('.capture > button')
    assert(await frames.count(), path)
    for (const frame of await frames.all()) {
      await frame.scrollIntoViewIfNeeded()
      const [fits, ratio] = await frame.evaluate(async button => {
        const image = button.querySelector('img')
        await image.decode()
        const ratio = image.naturalHeight / image.naturalWidth
        const reserved = Number(image.getAttribute('height')) / Number(image.getAttribute('width'))
        return [reserved === ratio && button.clientHeight === image.clientHeight && button.clientWidth === image.clientWidth &&
          Math.abs(button.clientWidth * ratio - button.clientHeight) < 1, ratio]
      })
      assert(fits, path + ' screenshot frame at ' + width)
      await frame.click()
      const enlarged = page.locator('.capture dialog[open] img')
      const proportional = await enlarged.evaluate(async (image, ratio) => {
        await image.decode()
        return Math.abs(image.clientWidth * ratio - image.clientHeight) < 1
      }, ratio)
      assert(proportional, path + ' expanded screenshot at ' + width)
      await page.keyboard.press('Escape')
    }
  }

  await go('/compare#compare-search-results')
  await landed('compare-search-results')
  await scroll('compare-features')
  await landed('compare-features')
  await go('/compare#kizunasearch-settings')
  await landed('kizunasearch-settings')
  await assertTuning(page)
  await go('/studio')
  await assertReviewBlockers(page)
  await go('/studio')
  await assertStudio(page)
  await go('/studio')
  await assertInstalledMatching(page)
  if (width === 1440) {
    await page.goto(reader.origin + '/studio', { waitUntil: 'networkidle' })
    await assertInstalledMatching(page)
  }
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
