import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const folder = process.env.KS_SHOTS
if (!folder) throw Error('Provide an output directory for the screenshots.')
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 },
  colorScheme: 'light', reducedMotion: 'reduce', deviceScaleFactor: 1 })
page.setDefaultTimeout(6000)

const visit = async url => {
  await page.goto('http://127.0.0.1:64420' + url, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
}
const capture = async (name, section = page) => {
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.activeElement?.blur())
  if (name.endsWith('.png')) await section.screenshot({ path: join(folder, name) })
  else await section.screenshot({ path: join(folder, name + '.jpg'), quality: 92, type: 'jpeg' })
  console.log('Captured', name)
}

try {
  await visit('/')
  await page.getByLabel('Search the audio catalog').fill('headpones')
  await page.waitForFunction(() => document.querySelectorAll('.panel mark').length > 4)
  await page.addStyleTag({ content: '.ss-home .hero{padding-block:0}.ss-home .opening{min-height:0}.ss-home .top{height:630px}.ss-home .bar nav,.ss-home .top{--header-height:70px}' })
  await capture('search')
  await page.setViewportSize({ width: 1200, height: 675 })
  await visit('/demos/cmdk?q=headphones')
  await page.locator('.response-time').waitFor()
  await capture('preview.png')

  await page.setViewportSize({ width: 1440, height: 940 })
  await visit('/studio')
  await page.getByRole('button', { name: 'SQL Editor', exact: true }).click()
  await capture('studio-connect')
  await page.getByRole('button', { name: 'Explore a sample project' }).click()
  await page.locator('.workspace table').waitFor()
  await capture('studio-columns')
  await page.getByRole('button', { name: 'Review SQL' }).click()
  await page.locator('pre').first().waitFor()
  await capture('studio-review')
  await page.getByRole('button', { name: 'Edit fields' }).click()
  await page.getByText('Fixed filters', { exact: false }).first().click()
  await page.getByLabel('Required value for published').selectOption({ label: 'True' })
  await page.locator('.settings').evaluate(el => el.scrollIntoView({ block: 'start' }))
  await capture('studio-conditions')
  await page.getByText('articles', { exact: true }).first().click()
  await page.getByLabel('Search title', { exact: true }).check()
  await page.getByLabel('Search body', { exact: true }).check()
  await page.getByLabel('Include in results title', { exact: true }).check()
  await page.locator('summary').filter({ hasText: 'Field weights' }).click()
  await page.getByLabel('Show Weight column').check()
  await page.getByLabel('Weight for title').fill('5')
  await page.locator('#search-columns').evaluate(el => el.scrollIntoView({ block: 'start' }))
  await capture('studio-weights')
  await page.getByText('Partial words, location, vectors and filters').click()
  await page.getByLabel('Embedding column').selectOption({ label: 'embedding' })
  await page.getByRole('button', { name: 'Review SQL' }).click()
  await page.locator('pre').first().waitFor()
  await page.getByText('Keep embedding up to date').click()
  const refresh = page.locator('details[open]').filter({ hasText: 'Keep embedding' })
  await refresh.locator('select').first().selectOption('backfill')
  await refresh.getByText('Copy refresh SQL').waitFor()
  await capture('refresh', refresh)
  // Use only the disconnected terminal state. The documentation capture must never pair a real project.
  await page.route('http://127.0.0.1:64421/connect/status', route =>
    route.fulfill({ json: { configured: false, connected: false, terminal: true } }))
  await page.goto('http://127.0.0.1:64421/', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Terminal', exact: true }).click()
  await capture('studio-pair')

  await visit('/examples/places')
  await page.locator('.pin').first().waitFor()
  await capture('places', page.locator('.places'))
  await visit('/examples/playground?q=wire%20hdpones')
  await page.getByLabel('Search products', { exact: true }).fill('wire hdpones')
  await page.locator('.catalog mark').first().waitFor()
  await capture('product-page', page.locator('.catalog'))
} finally {
  await browser.close()
}
