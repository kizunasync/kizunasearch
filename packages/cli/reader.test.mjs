import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { bridge } from './bridge.mjs'

test('standalone Studio serves the manual, examples and the same agent Markdown', async t => {
  const port = 35200 + process.pid % 12000
  const { server, origin } = bridge({ port })
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(port, '127.0.0.1', resolve))
  t.after(() => server.close())
  const request = path => fetch(new URL(path, origin))
  const { pages } = await (await request('/docs/index.json')).json()
  const html = new Map()
  for (const entry of pages) {
    assert.equal(new URL(entry.source).origin, origin)
    const guide = await request(entry.source)
    assert.equal(guide.status, 200)
    const text = await guide.text()
    assert.equal(createHash('sha256').update(text).digest('hex'), entry.sha256)
    assert.doesNotMatch(text, /<PlatformExamples|<AgentPrompt|<CommandPreview|<PlacesDemo|<ClientSetup|<!--\s*@include:/, entry.id)
    assert.doesNotMatch(text, /\bvendor\/|\.tgz\b|file:\.{1,2}\//, entry.id)
    const rendered = await request(entry.url)
    assert.equal(rendered.status, 200)
    html.set(entry.id, await rendered.text())
  }
  for (const path of ['guide', 'setup/cli', 'reference/types', 'clients/swift', 'clients/kotlin', 'clients/expo']) {
    assert(html.get(path)?.includes('<h1'))
  }
  assert.match(html.get('search/matching'), /<mark>Wi<\/mark>reless <mark>Spe<\/mark>a<mark>ker<\/mark>/)
  for (const client of ['expo', 'react', 'svelte', 'typescript', 'vanilla', 'vue']) {
    for (const install of ['npm install', 'pnpm add', 'yarn add', 'bun add']) {
      assert(html.get('clients/' + client).includes(install + ' kizunasearch'), client + ' ' + install)
    }
  }
  assert.match(html.get('clients/react'), /src="\/assets\/reader\.js"/)
  assert.match((await request('/assets/reader.js')).headers.get('content-type'), /javascript/)
  const planner = readFileSync(new URL('./wasm.mjs', import.meta.url), 'utf8')
  const module = await request('/assets/wasm.js')
  assert.match(module.headers.get('content-type'), /javascript/)
  assert(await module.text() === planner, 'Studio should serve the CLI planner unchanged')
  const studio = await (await request('/assets/studio.js')).text()
  assert(/['"]\.\/wasm\.js['"]/.test(studio), 'Studio should import the CLI planner')
  assert(!studio.includes(planner.slice(128, 256)), 'The Studio bundle embeds a second planner')
  assert.match(html.get('clients/vue'), /createClient\(url, key\)/)
  const development = html.get('contributing/development')
  for (const image of ['og.png', 'og-animated.gif', 'github.png']) {
    assert(development.includes('href="https://search.kizunasync.com/images/' + image + '"'), image)
  }
  const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
  const repository = 'https://github.com/kizunasync/kizunasearch'
  assert.equal(manifest.repository.url, 'git+' + repository + '.git')
  for (const suffix of ['', '/blob/main/tests/acceptance/README.md']) {
    assert(development.includes('href="' + repository + suffix + '"'), suffix)
  }
  const resources = new Set()
  for (const doc of html.values()) {
    for (const [, file] of doc.matchAll(/(?:href|src)="(\/[^"#]+)"/g)) resources.add(file)
  }
  for (const path of resources) {
    const response = await request(path)
    assert.equal(response.status, 200, path)
    await response.body.cancel()
  }
  for (const path of ['/demos/cmdk.js','/demos/cmdk.css','/images/places.jpg']) {
    assert.equal((await request(path)).status, 200, path)
  }
  for (const path of ['/book.json','/manual.json','/cli.mjs','/package.json','/downloads/private.zip']) {
    assert.equal((await request(path)).status, 404)
  }
})

test('the installed CLI can open every linked skill reference without network access', () => {
  const cli = fileURLToPath(new URL('cli.mjs', import.meta.url))
  const display = (...args) => JSON.parse(execFileSync(process.execPath, [
    cli, 'skill', 'display', ...args, '--output-format=json',
  ], { encoding:'utf8', timeout:5000 })).data.markdown
  const content = display()
  const references = Array.from(content.matchAll(/\]\((references\/[a-z-]+\.md)\)/g), match => match[1])
  assert.equal(new Set(references).size, 4)
  for (const path of references) {
    const expected = readFileSync(new URL('../../skills/kizunasearch/' + path, import.meta.url), 'utf8')
    assert.equal(display(path), expected)
    assert.doesNotMatch(expected, /<ClientSetup|<PlatformExamples|<DocImage|\]\(\/|\.tgz|\bvendor\//)
  }
  assert.throws(() => execFileSync(process.execPath, [
    cli, 'skill', 'display', 'references/../../package.json', '--json',
  ], { stdio:'pipe', timeout:5000 }))
})
