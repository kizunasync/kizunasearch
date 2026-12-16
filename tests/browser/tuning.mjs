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
  assert.deepEqual(await section.locator('.engine-label').allTextContents(), ['KizunaSearch', 'KizunaSearch'])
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

export async function assertReviewBlockers(page) {
  await page.getByRole('button', { name: 'SQL Editor', exact: true }).click()
  const columns = [{ name: 'id', type: 'integer' }, { name: 'version_slug', type: 'text' }]
  await page.locator('#tables-json').fill(JSON.stringify([
    { name: '_articles_v', key: 'id', rls: false, columns },
    { name: 'articles', key: 'id', rls: true, columns },
  ]))
  await page.getByRole('button', { name: 'Load tables' }).click()
  const review = page.getByRole('button', { name: 'Review SQL' })
  const status = page.locator('#review-status')
  const search = page.getByLabel('Search version_slug', { exact: true })
  await search.check()
  assert(await review.isDisabled())
  assert.equal(await review.getAttribute('aria-describedby'), 'review-status')
  assert.match(await status.innerText(), /RLS.*off.*_articles_v/)
  assert.match(await status.innerText(), /starts with a lowercase letter/)
  await page.getByRole('button', { name: 'articles', exact: true }).click()
  assert.match(await status.innerText(), /Select at least one column under Search/)
  await search.check()
  assert(await review.isEnabled())
  await page.getByLabel('Search id', { exact: true }).check()
  const ranking = page.locator('summary').filter({ hasText: 'Field weights' })
  await ranking.click()
  const toggle = page.getByLabel('Show Weight column')
  const header = page.locator('#search-columns th').filter({ hasText: 'Weight' })
  assert.equal(await header.count(), 0)
  await toggle.check()
  assert(await header.isVisible())
  assert.equal(await page.locator('#search-columns input[type=number]').count(), 2)
  assert.equal(await page.locator('.settings input[type=number]').count(), 0)
  const weight = page.getByLabel('Weight for id')
  assert.equal(await weight.inputValue(), '1')
  await page.getByLabel('Search id', { exact: true }).uncheck()
  assert.equal(await weight.count(), 0)
  await page.getByLabel('Search id', { exact: true }).check()
  await weight.fill('0')
  await toggle.uncheck()
  assert(await review.isDisabled())
  assert.match(await status.innerText(), /weight for id/)
  await status.getByRole('button').click()
  assert(await toggle.isChecked())
  assert(await weight.evaluate(el => document.activeElement === el))
  await weight.fill('5')
  assert.match(await ranking.innerText(), /Custom ranking/)
  await page.getByRole('button', { name: 'Reset weights' }).click()
  assert.equal(await weight.inputValue(), '1')
  assert.match(await ranking.innerText(), /Default ranking/)
  await page.getByRole('button', { name: 'Edit weights in table' }).click()
  assert(await page.getByLabel('Weight for version_slug').evaluate(el => document.activeElement === el))
  await weight.fill('5')
  await toggle.uncheck()
  assert.equal(await weight.count(), 0)
  assert.match(await ranking.innerText(), /Custom ranking/)
  const access = page.locator('summary').filter({ hasText: 'Function access' })
  await access.click()
  const role = page.getByLabel('Signed-in users', { exact: true })
  await role.uncheck()
  await access.click()
  assert(await review.isDisabled())
  assert.match(await status.innerText(), /Choose at least one role/)
  await status.getByRole('button').click()
  assert(await role.evaluate(el => document.activeElement === el))
  await role.check()
  assert(await review.isEnabled())
  await review.click()
  assert.match(await page.locator('pre').first().innerText(), /"weights":\{"id":5\}/)
}

async function saveConfig(page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save config' }).click()
  return JSON.parse(readFileSync(await (await download).path(), 'utf8'))
}

export async function assertStudio(page) {
  await page.getByRole('button', { name: 'SQL Editor', exact: true }).click()
  await page.getByRole('button', { name: 'Explore a sample project' }).click()
  const fixed = page.locator('summary').filter({ hasText: 'Fixed filters' })
  await fixed.click()
  const published = page.getByLabel('Required value for published')
  await published.selectOption({ label: 'True' })
  assert.match(await fixed.innerText(), /published is true/)
  assert.equal(await page.getByRole('link', { name: 'How fixed filters work' }).getAttribute('href'), '/setup/permissions#apply-a-fixed-filter')
  await page.locator('summary').filter({ hasText: 'Partial words, location' }).click()
  await page.getByLabel('Request filters', { exact: true }).check()
  const summary = page.locator('summary').filter({ hasText: 'Matching mode' })
  await summary.click()
  const toggle = page.getByLabel('Enable custom matching')
  assert.equal(await toggle.isChecked(), false)
  await toggle.check()
  const panel = page.locator('details').filter({ has: toggle })
  assert.equal(await panel.locator('input, select, textarea, button').count(), 1)
  assert.equal(await panel.getByRole('link', { name: 'See SDK and RPC examples' }).getAttribute('href'), '/search/matching#override-one-request')
  assert(await page.locator('.settings').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  const review = page.getByRole('button', { name: 'Review SQL' })
  await page.getByLabel('Search price', { exact: true }).check()
  await page.getByLabel('Search name', { exact: true }).uncheck()
  assert(await review.isDisabled())
  assert.match(await page.locator('#review-status').innerText(), /turn off custom matching/)
  await page.getByLabel('Search name', { exact: true }).check()
  await review.click()
  assert.match(await page.locator('pre').first().innerText(), /KizunaSearch:v6 /)
  const config = await saveConfig(page)
  assert.deepEqual(config.tuning, {})
  assert.deepEqual(config.where, { published: true })
  assert.equal(config.filters, true)
  await page.getByRole('button', { name: 'Edit fields' }).click()
  await fixed.click()
  await page.getByRole('button', { name: 'Clear fixed filters' }).click()
  await summary.click()
  assert(await toggle.isChecked())
  await toggle.uncheck()
  await review.click()
  assert.doesNotMatch(await page.locator('pre').first().innerText(), /ks_rules|fuzzystrmatch/)
  const cleared = await saveConfig(page)
  assert(!Object.hasOwn(cleared, 'tuning'))
  assert(!Object.hasOwn(cleared, 'where'))
  assert.equal(cleared.filters, true)
}

export async function assertInstalledMatching(page) {
  const tuning = {
    min_len_two_typos: 8, full_tolerance: true, matching: 'all',
    fields: { sku: { max_typos: 0, full_tolerance: false, prefix: false }, name: { prefix: 'last' } },
  }
  const columns = [{ name: 'id', type: 'integer' }, { name: 'name', type: 'text' }, { name: 'sku', type: 'text' }]
  const installed = { table: 'products', key: 'id', search: ['name', 'sku'], return: ['name'], weights: { name: 5 }, tuning }
  await page.getByRole('button', { name: 'SQL Editor', exact: true }).click()
  await page.locator('#tables-json').fill(JSON.stringify([
    { name: 'products', key: 'id', rls: true, columns, installed },
    { name: 'articles', key: 'id', rls: true, columns },
  ]))
  await page.getByRole('button', { name: 'Load tables' }).click()
  assert.equal(await page.getByLabel('Weight for name').inputValue(), '5')
  await page.locator('summary').filter({ hasText: 'Field weights' }).click()
  const weights = page.getByLabel('Show Weight column')
  await weights.uncheck()
  const toggle = page.getByLabel('Enable custom matching')
  const summary = page.locator('summary').filter({ hasText: 'Matching mode' })
  await summary.click()
  assert(await toggle.isChecked())
  await toggle.uncheck()
  assert(await page.getByText(/removes the installed matching defaults/).isVisible())
  await toggle.check()
  await page.getByLabel('Include in results sku').check()
  await page.getByRole('button', { name: 'articles', exact: true }).click()
  assert(!await toggle.isChecked())
  await page.getByRole('button', { name: 'products', exact: true }).click()
  assert(await toggle.isChecked())
  assert(!await weights.isChecked())
  const review = page.getByRole('button', { name: 'Review SQL' })
  await review.click()
  const saved = await saveConfig(page)
  assert.deepEqual(saved.weights, installed.weights)
  assert(!Object.hasOwn(saved, 'showWeights'))
  assert.deepEqual(saved.tuning, tuning)
  assert.deepEqual(saved.return, ['name', 'sku'])
  await page.getByRole('button', { name: 'Edit fields' }).click()
  await page.getByLabel('Search sku', { exact: true }).uncheck()
  assert(await page.getByText(/removes their matching rules.*sku/).isVisible())
  await review.click()
  assert.deepEqual((await saveConfig(page)).tuning, { ...tuning, fields: { name: tuning.fields.name } })
}
