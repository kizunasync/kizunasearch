import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { withSearch } from 'kizunasearch'

const { KS_URL, KS_KEY, KS_CASES, KS_RESULTS } = process.env
if (!KS_URL || !KS_KEY || !KS_CASES || !KS_RESULTS) throw new Error('Missing fixture settings.')
const client = createClient(KS_URL, KS_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const search = withSearch(client)
const items = JSON.parse(await readFile(KS_CASES, 'utf8'))
const results: unknown[] = []

for (const { table, q, page, field, comparison, options } of items) {
  try {
    const relation = search.from(table)
    const params = { field, comparison, options, signal: AbortSignal.timeout(6000) }
    const result = page
      ? await relation.page(q, { ...params, page })
      : await relation.search(q, params)
    results.push(result)
  } catch (error) {
    results.push({ rejected: true, reason: error instanceof Error ? error.name : 'PostgREST' })
  }
}
await writeFile(KS_RESULTS, JSON.stringify(results))
