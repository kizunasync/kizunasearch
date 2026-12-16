import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'

const { KS_URL, KS_KEY, KS_CASES, KS_RESULTS } = process.env
const env = { KIZUNASEARCH_SELF_FIXTURE_URL: KS_URL, KIZUNASEARCH_SELF_FIXTURE_ANON_KEY: KS_KEY }
const execute = promisify(execFile)
const results = []
for (const { table, q, field, comparison, options, page } of JSON.parse(await readFile(KS_CASES, 'utf8'))) {
  const args = ['node_modules/kizunasearch/cli.mjs', 'search', '--json', '--remote=self:fixture', '--table', table, '--query=' + q]
  if (field) args.push('--field', field)
  if (comparison) args.push('--comparison', comparison)
  if (options) args.push('--options', JSON.stringify(options))
  if (page) args.push('--page', JSON.stringify(page))
  try {
    const { stdout } = await execute(process.execPath, args, { env })
    const result = JSON.parse(stdout)
    results.push(page ? result.page : result.hits)
  } catch (error) {
    if (error.code !== 1 && error.code !== 2) throw error
    results.push({ rejected: true, reason: error.stderr.slice(0, 160) })
  }
}
await writeFile(KS_RESULTS, JSON.stringify(results))
