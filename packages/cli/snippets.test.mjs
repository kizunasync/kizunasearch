import assert from 'node:assert/strict'
import test from 'node:test'
import { literal, snippets } from './snippets.mjs'

test('generated samples escape punctuation, control characters and dollar signs', () => {
  const query = 'I said "it\'s $5"\n\\romance'
  const results = snippets('kizunasearch_books', query, 'title')
  assert.equal(results.length, 11)
  for (const { id, code, native } of results) {
    for (const source of [code, native]) {
      assert(!source.includes('\n\\romance'), id)
      if (['dart', 'kotlin'].includes(id)) assert(source.includes("it's \\$5"), id)
    }
    assert(!native.includes('import KizunaSearch'))
    assert(!native.includes("from 'kizunasearch'"))
  }
  assert.equal(literal('abc\u0007', 'swift'), '"abc\\u{7}"')
  assert.equal(literal('a\u2028b', 'csharp'), '"a\\u2028b"')
})

test('the JavaScript sample passes the original query through a Supabase client', async () => {
  const query = 'café \\\\"$5\' 🎵\n'
  const sample = snippets('kizunasearch_books', query, 'title').find(
    (s) => s.id === 'vanilla',
  )
  const run = new Function(
    'supabase',
    'return (async () => {\n' + sample.native + '\n})()',
  )
  let received
  await run({
    rpc(name, params) {
      received = { name, params }
      return { data: [] }
    },
  })
  assert.deepEqual(received, {
    name: 'kizunasearch_books',
    params: { q: query, search_field: 'title' },
  })
})
