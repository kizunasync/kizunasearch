import assert from 'node:assert/strict'
import test from 'node:test'
import { publishedPages } from '../scripts/publication.mjs'

const page = (name, app = 'new', content = 'current') =>
  '<script src="/assets/app.' + app + '.js"></script>' +
  '<link href="/assets/' + name + '.md.' + content + '.lean.js">'

function built(path) {
  if (path.endsWith('.json')) return path
  return page(path.replace('.html', ''))
}

function live(path) {
  return built(path === '/' ? 'index.html' : path.slice(1) + (path.endsWith('.json') ? '' : '.html'))
}

test('a fresh index alone cannot approve an older home or comparison page', async () => {
  let round = 0
  const responses = await publishedPages(built, path => {
    if (round === 0 && path === '/') return page('index', 'old')
    if (round === 1 && path === '/compare') return page('compare', 'new', 'old')
    if (round === 2 && path === '/docs/index.json') return 'previous'
    if (round === 3 && path === '/faq') throw Error('CDN unavailable')
    return live(path)
  }, { pause() { round++ }, now: () => round * 3000, timeout: 15000 })
  assert.equal(round, 4)
  assert.equal(responses.get('/'), live('/'))
  assert.equal(responses.size, 5)
})

test('the release fails at the deadline with the stale route and fetch error', async () => {
  await assert.rejects(publishedPages(built, path => {
    if (path === '/faq') throw Error('HTTP 404')
    if (path.startsWith('/.well-known')) return 'old'
    return live(path)
  }, { timeout: 0 }), /agent-skills\/index\.json.*\/faq \(HTTP 404\)/)
})

test('a broken local build fails before fetching the public site', async () => {
  await assert.rejects(publishedPages(() => '', () => assert.fail('Unexpected request')), /Missing built assets/)
})
