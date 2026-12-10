import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { compile, compileModule } from 'svelte/compiler'
import { compileScript, parse } from '@vue/compiler-sfc'
import { snippets } from '../../packages/cli/snippets.mjs'
import { database } from '../acceptance/fixture.mjs'
import { workspace } from '../acceptance/setup.mjs'

const browserDir = fileURLToPath(new URL('.', import.meta.url))
const installed = join(workspace(), 'node/node_modules')
const demo = fileURLToPath(new URL('../../examples/platforms/', import.meta.url))
const frameworks = ['vanilla', 'react', 'vue', 'svelte', 'expo']
const guides = new Map()

// Compile the same fragments the documentation renders, including the two stateful hooks.
function guideSource(id, source) {
  if (id === 'typescript') return { contents: source + '\nexport const run = search', loader: 'ts' }
  if (id === 'vanilla') {
    const imports = source.match(/^import .+\n/gm) ?? []
    const body = source.replace(/^import .+\n/gm, '')
    return { contents: imports.join('') + '\nexport async function run(supabase) {\n' + body + '\nreturn hits\n}' }
  }
  if (id === 'vue') {
    return { contents: source + '\nexport async function run() { await search(); return results.value }' }
  }
  if (id === 'svelte') {
    const module = source + '\nexport async function run() { await search(); return $state.snapshot(results) }'
    return { contents: compileModule(module, { generate: 'client', filename: 'guide.svelte.js' }).js.code }
  }
  return { contents: source + `
    import { createElement, useEffect, useRef } from 'react'
    import { createRoot } from 'react-dom/client'
    export function run(supabase) {
      return new Promise((resolve, reject) => {
        const node = createRoot(document.createElement('div'))
        function Guide() {
          const { results, search } = useSearch(supabase)
          const started = useRef(false)
          useEffect(() => {
            if (started.current) {
              resolve(results)
              queueMicrotask(() => node.unmount())
            } else {
              started.current = true
              search().catch(reject)
            }
          }, [results])
          return null
        }
        node.render(createElement(Guide))
      })
    }` }
}

for (const field of [undefined, 'name']) {
  for (const item of snippets('kizunasearch_products', 'headpones', field)) {
    if (![...frameworks, 'typescript'].includes(item.id)) continue
    for (const mode of ['code', 'native']) {
      const key = [item.id, mode, field ?? 'all'].join('-')
      guides.set(key, guideSource(item.id, item[mode]))
    }
  }
}
assert.equal(guides.size, 24)
const dashboard = `
  import { createClient } from '@supabase/supabase-js'
  import { createElement } from 'react'
  import { createRoot } from 'react-dom/client'
  import { createApp } from 'vue'
  import { mount } from 'svelte'
  import { mountProducts } from './products.js'
  import { searchProducts } from './products.ts'
  import Products from './Products.jsx'
  import Expo from './ProductsExpo.jsx'
  import Vue from './Products.vue'
  import Svelte from './Products.svelte'
  const supabase = window.supabase = createClient(location.origin, window.fixtureKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const root = document.querySelector('#root')
  const view = location.pathname.slice(1)
  if (view === 'react' || view === 'expo') {
    const component = view === 'react' ? Products : Expo
    createRoot(root).render(createElement(component, { supabase }))
  }
  if (view === 'vue') createApp(Vue, { supabase }).mount(root)
  if (view === 'svelte') mount(Svelte, { target: root, props: { supabase } })
  if (view === 'vanilla') mountProducts(root, supabase)
  window.typed = (q, signal) => searchProducts(supabase, q, signal)
  window.guides = {${Array.from(guides.keys(), (key, i) => JSON.stringify(key) + ': run' + i).join(',\n')}}
  ${Array.from(guides.keys(), (key, i) => 'import { run as run' + i + " } from 'guide:" + key + "'").join('\n')}
`

const assets = await build({
  write: false,
  bundle: true,
  minify: true,
  alias: { 'react-native': 'react-native-web' },
  nodePaths: [installed, join(browserDir, 'node_modules')],
  absWorkingDir: browserDir,
  define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false' },
  stdin: { contents: dashboard, resolveDir: demo, sourcefile: 'examples.js' },
  plugins: [{
    name: 'platforms',
    setup(bundle) {
      bundle.onResolve({ filter: /^guide:/ }, args => ({ namespace: 'guide', path: args.path.slice(6) }))
      bundle.onLoad({ filter: /.*/, namespace: 'guide' }, ({ path }) => ({
        ...guides.get(path), resolveDir: browserDir,
      }))
      bundle.onLoad({ filter: /\.vue$/ }, async ({ path }) => {
        const { descriptor, errors } = parse(await readFile(path, 'utf8'), { filename: path })
        assert.deepEqual(errors, [])
        return { contents: compileScript(descriptor, { id: 'products', inlineTemplate: true }).content }
      })
      bundle.onLoad({ filter: /\.svelte$/ }, async ({ path }) => ({
        contents: compile(await readFile(path, 'utf8'), { filename: path, generate: 'client' }).js.code,
      }))
    },
  }],
})

const { target, anonToken } = await database()
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
const page = await browser.newPage()
page.setDefaultTimeout(6000)
const errors = []
const calls = []
let simulateOutage = false
page.on('pageerror', error => errors.push(error.message))
const origin = 'http://127.0.0.1:55372'
const endpoint = '/rest/v1/rpc/kizunasearch_products'
await page.route('**/*', async route => {
  const request = route.request()
  const url = new URL(request.url())
  if (url.origin !== origin) return route.abort()
  if (url.pathname === '/app.js') {
    return route.fulfill({ contentType: 'application/javascript', body: assets.outputFiles[0].text })
  }
  if (request.isNavigationRequest()) {
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><main id="root"></main><script src="/app.js"></script>',
    })
  }
  if (request.method() !== 'POST' || url.pathname !== endpoint) return route.abort()
  if (simulateOutage) return route.fulfill({ status: 503, json: { message: 'Fixture unavailable' } })
  const headers = request.headers()
  if (headers.apikey !== anonToken() || headers.authorization !== 'Bearer ' + anonToken()) {
    errors.push('Missing client authentication')
    return route.abort()
  }
  const reply = await fetch(target + '/rpc/kizunasearch_products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: headers.authorization },
    body: request.postData(),
    signal: AbortSignal.timeout(6000),
  })
  const body = await reply.text()
  calls.push({ status: reply.status, params: request.postDataJSON(), data: JSON.parse(body) })
  return route.fulfill({ status: reply.status, contentType: 'application/json', body })
})

async function submit(query, expected) {
  await page.locator('input').fill(query)
  const button = page.getByRole('button', { name: 'Search', exact: true })
  const completed = page.waitForResponse(origin + endpoint)
  await button.click()
  const reply = await completed
  assert.equal(reply.status(), simulateOutage ? 503 : 200)
  await page.getByText(expected, { exact: true }).first().waitFor()
  assert(!await page.getByText('Prototype Headphones').count())
  await button.waitFor()
}

function four(hits) {
  assert.deepEqual(hits.map(hit => hit.id).sort(), ['1', '2', '3', '8'])
}
try {
  await page.addInitScript(key => { window.fixtureKey = key }, anonToken())
  for (const name of frameworks) {
    await page.goto(origin + '/' + name)
    const start = calls.length
    await submit('headphones', 'Wireless Headphones')
    four(calls.at(-1).data)
    await submit('wispeker', 'Wireless Speaker')
    await submit('Prototype', 'Try a different product name.')
    assert.deepEqual(calls.at(-1).data, [])
    simulateOutage = true
    await submit('piano', 'Search failed. Try again.')
    simulateOutage = false
    await submit('hdpones', 'Studio Headphones')
    four(calls.at(-1).data)
    assert.equal(calls.length, start + 4)
    assert.deepEqual(errors, [])
    console.log(name, 'passed search, fragments, RLS, failure and retry')
  }
  await page.goto(origin + '/guides')
  for (const name of guides.keys()) {
    const start = calls.length
    const hits = await page.evaluate(key => window.guides[key](window.supabase), name)
    four(hits)
    assert.equal(calls.length, start + 1, name)
    assert.equal(calls.at(-1).params.search_field, name.endsWith('-all') ? undefined : 'name', name)
    assert.deepEqual(hits, calls.at(-1).data, name)
  }
  const before = calls.length
  four(await page.evaluate(() => window.typed(' hdpones ')))
  assert.deepEqual(await page.evaluate(() => window.typed('  ')), [])
  assert(await page.evaluate(() => window.typed('a'.repeat(81)).then(() => false, e => e instanceof RangeError)))
  assert(await page.evaluate(() => window.typed('piano', AbortSignal.abort()).then(() => false, () => true)))
  assert.equal(calls.length, before + 1)
  assert.deepEqual(errors, [])
  assert(calls.every(call => call.status === 200))
  console.log(guides.size, 'SDK and RPC snippets, 4 TypeScript behaviors and', calls.length, 'PostgREST responses verified')
} catch (error) {
  console.error('Last page:', page.url(), 'runtime errors:', errors, 'last input:', calls.at(-1)?.params)
  throw error
} finally {
  await browser.close()
}
