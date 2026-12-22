import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { version } from '../generated/release.mjs'
import { publishedPages } from '../scripts/publication.mjs'
import { publicHtml } from '../scripts/public-html.mjs'
import { archive } from '../scripts/archive.mjs'
import { organization } from '../shared/organization.mjs'

const page = (name, app = 'new', content = 'current') =>
  '<script src="/assets/app.' + app + '.js"></script>' +
  '<link href="/assets/' + name + '.md.' + content + '.lean.js">'

function built(path) {
  if (path === 'demos/cmdk.html') return '<main><span class="product-label">Guitar</span></main>'
  if (path.endsWith('.json')) return path
  const assets = page(path.replace('.html', '').replaceAll('/', '_'))
  if (path === 'agents/mcp.html') return assets + '<code><!--email_off-->kizunasearch@1.2.3<!--/email_off--></code>'
  return assets
}

function live(path) {
  return built(path === '/' ? 'index.html' : path.slice(1) + (path.endsWith('.json') ? '' : '.html'))
}

test('any stale route blocks publication until all routes match in the same poll', async () => {
  const ready = path => live(path).replace('<!--email_off-->', '').replace('<!--/email_off-->', '')
  const pages = ['/', '/compare', '/faq', '/privacy', '/terms', '/studio', '/agents/mcp', '/reference/cli']
  const staleData = new Map([
    ['/docs/index.json', 'previous'],
    ['/.well-known/agent-skills/index.json', 'previous'],
    ['/demos/cmdk', '<main>Launching…</main>'],
  ])
  const routes = [...pages, ...staleData.keys()]
  for (const [asset, previous] of [
    ['.md.current.lean.js', '.md.old.lean.js'],
    ['/assets/app.new.js', '/assets/app.old.js'],
  ]) {
    let round = 0
    const responses = await publishedPages(built, path => {
      if (path === routes[round]) return staleData.get(path) ?? ready(path).replace(asset, previous)
      if (round === routes.length && path === '/faq') throw Error('CDN unavailable')
      if (round === routes.length + 1 && path === '/agents/mcp') {
        return ready(path).replace('kizunasearch@1.2.3', '[email protected]')
      }
      return ready(path)
    }, { pause() { round++ }, now: () => round * 3000, timeout: (routes.length + 2) * 3000 })
    assert.equal(round, routes.length + 2)
    assert.deepEqual(responses, new Map(routes.map(path => [path, ready(path)])))
  }
})

test('the release fails at the deadline with the stale route and fetch error', async () => {
  await assert.rejects(publishedPages(built, path => {
    if (path === '/faq') throw Error('HTTP 404')
    if (path.startsWith('/.well-known')) return 'old'
    return live(path)
  }, { timeout: 0 }), /agent-skills\/index\.json.*\/faq \(HTTP 404\)/)
})

test('a broken local build fails before fetching the public site', async () => {
  const emptyCatalog = path => path === 'demos/cmdk.html' ? '<main>Launching…</main>' : built(path)
  await assert.rejects(publishedPages(emptyCatalog, () => assert.fail('Unexpected request')), /Missing built product catalog/)
  await assert.rejects(publishedPages(() => '', () => assert.fail('Unexpected request')), /Missing built assets/)
})

test('protects every published package command and legal contact from email rewriting', () => {
  const pinned = 'kizunasearch@' + version
  const commands = [pinned, 'npx ' + pinned + ' --version']
  const code = text => '<code>' + text + '</code>'
  const protectedText = text => '<!--email_off-->' + text + '<!--/email_off-->'
  const untouched = ['kizunasearch@next', pinned + ' --help', 'example@example.org'].map(code).join('')
  const external = '<a href="mailto:example@example.org">Contact</a>'
  for (const [slug, label] of [
    ['index', 'Contact'], ['privacy', organization.email], ['terms', organization.email], ['agents/mcp', null],
  ]) {
    const contact = '<a href="mailto:' + organization.email + '">' + (label ?? 'Contact') + '</a>'
    const input = commands.map(code).join('') + untouched + contact + external
    const expected = commands.map(command => code(protectedText(command))).join('') +
      untouched + (label ? protectedText(contact) : contact) + external
    assert.equal(publicHtml(slug, input), expected, slug)
    assert.equal(publicHtml(slug, expected), expected, slug + ' on repeated export')
  }
})

for (const compress of [true, false]) test('archive ignores checkout timestamps and modes with compression ' + compress, () => {
  const root = mkdtempSync(join(tmpdir(), 'ks-skill-archive-'))
  const source = join(root, 'source')
  mkdirSync(join(source, 'references'), { recursive: true })
  const files = ['SKILL.md', 'references/setup.md']
  for (const name of files) writeFileSync(join(source, name), name + '\n')
  const build = name => archive(join(root, name), [
    [source, [files[0]]], [source, [files[1]]],
  ], { compress })
  const original = build('original')
  for (const [index, [year, mode]] of [[1985, 0o600], [2005, 0o644], [2030, 0o755]].entries()) {
    const modified = new Date(Date.UTC(year, 0, 1))
    for (const name of files) {
      chmodSync(join(source, name), mode)
      utimesSync(join(source, name), modified, modified)
    }
    assert.deepEqual(build(String(index)), original)
  }
  writeFileSync(join(source, files[1]), 'changed\n')
  assert.notDeepEqual(build('changed'), original)
  for (const names of [['../outside'], ['/absolute'], ['-r'], [files[0], files[0]]]) {
    assert.throws(() => archive(join(root, 'invalid'), [[source, names]]), /Invalid or repeated/)
  }
})
