import { cpSync, lstatSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pages } from '../navigation.mjs'

const source = fileURLToPath(new URL('../', import.meta.url))
if (!process.argv[2]) throw Error('Provide a new output directory')
const target = resolve(process.argv[2])
if (target.startsWith(source)) throw Error('Stage outside the documentation tree')
mkdirSync(target, { mode: 0o700 })
const assets = ['assets/appearance.js', 'assets/appearance.css', 'demos/cmdk.html', 'demos/cmdk.js', 'demos/cmdk.css', 'images', 'catalog.sql', 'cmdk.png', 'downloads/kizunasearch-skill.zip', 'downloads/kizunasearch-places.zip', 'downloads/kizunasearch-catalog.zip', 'downloads/kizunasearch-cmdk.zip', 'downloads/kizunasearch-platforms.zip', 'mark.svg', 'mark.png', 'robots.txt']
const paths = [
  '.vitepress/config.mjs', '.vitepress/theme', 'navigation.mjs',
  'package.json', 'package-lock.json', 'vercel.json', 'api/search.js', 'api/catalog.js', 'api/places.js',
  'shared/client-search.md', 'shared/supabase-install.md',
  'scripts/archive.mjs', 'scripts/demo-api.mjs',
  'shared/organization.mjs', 'shared/home-faq.mjs', 'shared/availability.mjs', 'shared/comparison.mjs', 'shared/public-results.mjs', 'shared/places.mjs', 'shared/requests.mjs', 'shared/vectors.json', 'shared/product-page.mjs', 'shared/product-config.mjs', 'shared/search.mjs', 'shared/prompts.mjs', 'generated/products.mjs', 'generated/sdk.mjs', 'generated/planner.mjs', 'generated/refresh.mjs', 'generated/snippets.mjs', 'generated/client-setup.mjs', 'shared/cafes.json', 'generated/advanced.mjs', 'generated/page.mjs', 'generated/fragments.mjs', 'generated/tiers.mjs', 'generated/tuning.mjs', 'generated/lifecycle.mjs', 'generated/core.mjs', 'generated/wasm.mjs', 'generated/release.mjs', 'scripts/export.mjs', 'scripts/highlight.mjs', 'scripts/platforms.mjs', 'generated/platforms.mjs',
  'scripts/verify.mjs', 'scripts/publication.mjs', 'scripts/public-html.mjs', 'tests/publication.test.mjs', 'tests/search.test.mjs', 'tests/demos.test.mjs', 'tests/site.test.mjs',
  ...pages.map(page => 'site/' + page.slug + '.md'),
  ...assets.map(file => 'site/public/' + file)
]

for (const path of paths) {
  cpSync(source + path, resolve(target, path), {
    recursive: true,
    filter: name => {
      if (lstatSync(name).isSymbolicLink()) throw Error('Unexpected link in ' + path)
      return true
    }
  })
}
console.log('Staged the public website and example.')
