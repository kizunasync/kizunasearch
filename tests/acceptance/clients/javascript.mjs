import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { withSearch } from 'kizunasearch'

const env = process.env
const client = createClient(env.KS_URL, env.KS_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const search = withSearch(client)
const cases = JSON.parse(await readFile(env.KS_CASES, 'utf8'))
const results = []
for (const { table, q, field, comparison, options, page } of cases) {
  try {
    const source = search.from(table)
    const params = { field, comparison, options }
    results.push(await (page ? source.page(q, { ...params, page }) : source.search(q, params)))
  } catch (error) {
    results.push({ rejected: true, reason: error.name ?? error.code })
  }
}
await writeFile(env.KS_RESULTS, JSON.stringify(results))
