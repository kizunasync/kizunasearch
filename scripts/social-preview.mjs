import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { search } from '../docs/shared/search.mjs'
import { productDescription } from '../docs/navigation.mjs'

const { chromium } = createRequire(new URL('../tests/browser/package.json', import.meta.url))('playwright-core')
const pub = new URL('../docs/site/public/images/', import.meta.url)
const home = readFileSync(new URL('../docs/.vitepress/dist/index.html', import.meta.url), 'utf8')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })

async function generate() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(new URL('social-preview.html', import.meta.url).href)
  await page.locator('.description').evaluate((el, text) => { el.textContent = text }, productDescription)
  const queries = ['headpones', 'wispeker']
  const states = queries.map(q => search(q).hits)
  assert.deepEqual(states.map(hits => hits.length), [4, 1], 'Update the poster layout and social descriptions for this catalog')
  await page.evaluate(async ({ home, states }) => {
    const source = new DOMParser().parseFromString(home, 'text/html')
    const template = document.querySelector('template')
    const lists = states.map(hits => {
      const results = document.createElement('div')
      for (const { id, name, brand, name_ranges } of hits) {
        const row = template.content.firstElementChild.cloneNode(true)
        const art = source.getElementById('product-' + id)?.closest('.art')
        if (art) row.querySelector('.art').replaceWith(art.cloneNode(true))
        else if (name !== 'Wireless Speaker') throw Error('Missing product art for ' + name)
        row.querySelector('small').textContent = brand
        const title = row.querySelector('strong')
        let start = 0
        for (const [left, right] of name_ranges) {
          const mark = document.createElement('mark')
          mark.textContent = name.slice(left, right)
          title.append(name.slice(start, left), mark)
          start = right
        }
        title.append(name.slice(start))
        results.append(row)
      }
      return results
    })
    const rows = document.querySelector('.rows')
    const field = document.querySelector('.input span')
    const count = document.querySelector('.meta span')
    const pulse = document.querySelectorAll('#plane [stroke-dasharray]')
    const [expanded, compact] = lists.map(list => list.childElementCount)
    window.draw = ({ state, text, cursor, progress, offset, pending }) => {
      rows.replaceChildren(lists[pending ? 0 : state])
      rows.classList.toggle('pending', pending)
      field.textContent = text
      const total = lists[state].childElementCount
      count.textContent = pending ? 'Searching…' : total + (total === 1 ? ' result' : ' results')
      field.style.setProperty('--cursor', cursor)
      const visibleRows = compact + (expanded - compact) * progress
      rows.style.height = visibleRows * rows.firstElementChild.firstElementChild.offsetHeight + 'px'
      for (const [i, line] of pulse.entries()) {
        line.setAttribute('stroke-dashoffset', offset - i * 34)
      }
    }
    await Promise.all([document.fonts.load('800 76px Manrope'), document.fonts.load('460 21px Geist')])
    await document.fonts.ready
    if (!document.querySelector('.brand img').naturalWidth) throw Error('Missing logo')
  }, { home, states })

  // Each half-loop holds one completed search, then types the next query while the panel resizes.
  async function frame(t) {
    if (t === 0) {
      const fits = await page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect()
        return box('.brand').bottom + 20 < box('h1').top &&
          box('.description').bottom + 20 < box('footer').top &&
          box('footer').bottom < innerHeight
      })
      assert(fits, 'The preview text needs more space')
    }
    const state = t >= 28 && t < 76 ? 1 : 0
    const next = t >= 48 ? 0 : 1
    const cycle = t % 48
    const text = cycle < 19
      ? queries[1 - next]
      : queries[next].slice(0, cycle - 18)
    const phase = Math.max(0, Math.min(1, (cycle - 20) / 5))
    const smooth = phase ** 2 * (3 - 2 * phase)
    await page.evaluate(args => window.draw(args), {
      state, text, pending: cycle >= 19 && cycle < 28,
      cursor: (cycle >= 19 && cycle < 31) || t % 12 < 7 ? 1 : 0,
      progress: next === 1 ? 1 - smooth : smooth, offset: -135 - 1000 * t / 96,
    })
    return page.screenshot()
  }

  const poster = await frame(0)
  assert(poster.byteLength < 1_000_000)
  writeFileSync(new URL('og.png', pub), poster)
  await page.setViewportSize({ width: 1280, height: 640 })
  const github = await frame(0)
  assert(github.byteLength < 1_000_000)
  writeFileSync(new URL('github.png', pub), github)

  await page.setViewportSize({ width: 1200, height: 630 })
  const frames = [poster]
  for (let i = 1; i < 96; i++) frames.push(await frame(i))
  const gif = execFileSync('ffmpeg', [
    '-v', 'error', '-f', 'image2pipe', '-framerate', '12', '-i', 'pipe:0',
    '-filter_complex', 'split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop', '0', '-f', 'gif', 'pipe:1',
  ], { input: Buffer.concat(frames), maxBuffer: 8_000_000 })
  assert(gif.byteLength < 1_000_000, 'Animated card exceeds 1 MB')
  writeFileSync(new URL('og-animated.gif', pub), gif)
  console.log('Rendered previews in', fileURLToPath(pub))
}

try {
  await generate()
} finally {
  await browser.close()
}
