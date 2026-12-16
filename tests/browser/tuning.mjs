import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tuningExamples } from '../../docs/shared/comparison.mjs'

const productNames = new Map([...readFileSync(new URL('../../examples/cmdk/demo/catalog.sql', import.meta.url), 'utf8')
  .matchAll(/^\s*\((\d+), '([^']+)',/gm)].map(match => [match[1], match[2]]))
const markedText = (id, ranges) => {
  const chars = Array.from(productNames.get(id))
  return ranges.map(([start, length]) => chars.slice(start, start + length).join(''))
}

export async function assertTuning(page) {
  const section = page.getByRole('region', { name: 'How settings change the results' })
  assert.equal(await section.count(), 1)
  assert.equal(await section.getByRole('button').count(), tuningExamples.length)
  const link = section.getByRole('link', { name: 'Customize a table' })
  assert.equal(await link.getAttribute('href'), '/search/matching#customize-a-table')
  for (const example of tuningExamples) {
    const button = section.getByRole('button', { name: example.label, exact: true })
    await button.focus()
    await page.keyboard.press('Enter')
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    const sides = section.locator('.tuning-side')
    assert.equal(await sides.count(), 2)
    for (const [index, key] of ['before', 'after'].entries()) {
      const side = example[key]
      const panel = sides.nth(index)
      assert.equal((await panel.locator('strong').textContent()).trim(), side.title, example.label)
      const count = side.ids.length
      assert.equal((await panel.locator('.tuning-meta span').textContent()).trim(), count + (count === 1 ? ' match' : ' matches'), example.label)
      if (count === 0) {
        assert.equal((await panel.locator('.tuning-empty').textContent()).trim(), 'No matching products', example.label)
      } else {
        const title = (await panel.locator('.tuning-name').innerText()).replace(/\s+/g, ' ').trim()
        assert.equal(title.startsWith(productNames.get(side.ids[0])), true, example.label + ' ' + title)
        assert.deepEqual(await panel.locator('.tuning-name mark').allTextContents(), markedText(side.ids[0], side.marks), example.label)
      }
      assert.deepEqual(JSON.parse(await panel.locator('.tuning-json').textContent()), side.tuning, example.label)
    }
    assert.equal((await section.locator('.tuning-why').textContent()).trim(), example.why, example.label)
  }
}

export async function assertStudio(page) {
  await page.getByRole('button', { name: 'SQL Editor', exact: true }).click()
  await page.getByRole('button', { name: 'Explore a sample project' }).click()
  const summary = page.locator('summary').filter({ hasText: 'Search settings' })
  await summary.click()
  const toggle = page.getByLabel('Customize matching')
  assert.equal(await toggle.isChecked(), false)
  await toggle.check()
  assert.equal(await page.locator('#tuning-prefix').inputValue(), 'last')
  const length = page.locator('#tuning-min_len_2typo')
  assert.equal(await length.inputValue(), '7')
  await length.fill('8')
  await length.press('Tab')
  await page.getByLabel('Prefix for name').selectOption('false')
  await page.getByLabel('Max typos for name').selectOption('0')
  await page.getByRole('button', {name:'Review SQL'}).click()
  const sql = await page.locator('pre').first().innerText()
  assert.match(sql, /KizunaSearch:v5 /)
  const download = page.waitForEvent('download')
  await page.getByRole('button', {name:'Save config'}).click()
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  assert.deepEqual(saved.tuning, {min_len_2typo:8, fields:{name:{prefix:false,max_typos:0}}})
  await page.getByRole('button', {name:'Edit fields'}).click()
  if (!(await toggle.isVisible())) await summary.click()
  assert.equal(await length.inputValue(), '8')
  await page.getByRole('button', {name:'Reset tuning'}).click()
  assert.equal(await toggle.isChecked(), false)
  await page.getByRole('button', {name:'Review SQL'}).click()
  assert.doesNotMatch(await page.locator('pre').first().innerText(), /ks_rules|fuzzystrmatch/)
}
