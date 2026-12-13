import assert from 'node:assert/strict'
import test from 'node:test'
import { publishedPages } from '../scripts/publication.mjs'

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

test('publication requires fresh pages and a complete catalog in the same poll', async () => {
  let round = 0
  const responses = await publishedPages(built, path => {
    if (round === 0 && path === '/') return page('index', 'old')
    if (round === 1 && path === '/compare') return page('compare', 'new', 'old')
    if (round === 2 && path === '/docs/index.json') return 'previous'
    if (round === 3 && path === '/faq') throw Error('CDN unavailable')
    if (round === 4 && path === '/demos/cmdk') return '<main>Launching…</main>'
    if (round === 5 && path === '/privacy') return page('privacy', 'old')
    if (round === 6 && path === '/terms') return page('terms', 'old')
    if (round === 7 && path === '/studio') return page('studio', 'old')
    if (round === 8 && path === '/agents/mcp') return page('agents_mcp') + '<code>[email protected]</code>'
    if (round === 9 && path === '/reference/cli') return page('reference_cli', 'old')
    return live(path).replace('<!--email_off-->', '').replace('<!--/email_off-->', '')
  }, { pause() { round++ }, now: () => round * 3000, timeout: 30000 })
  assert.equal(round, 10)
  assert.equal(responses.get('/'), live('/'))
  assert.equal(responses.get('/demos/cmdk'), live('/demos/cmdk'))
  assert.equal(responses.size, 11)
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
