import { prepareSkill } from './skill-references.mjs'
import { preparePlaces } from './places.mjs'
import { productConfig, priceFor } from '../shared/product-config.mjs'
import { plan } from '../../packages/cli/planner.mjs'
import { manualPage } from './platforms.mjs'
import { clientSetup } from '../../packages/cli/client-setup.mjs'
import { platforms, snippets } from '../../packages/cli/snippets.mjs'
import { pages } from '../navigation.mjs'
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const example = root + 'examples/cmdk/'
const assets = root + 'docs/site/public/'
const sql = readFileSync(example + 'demo/catalog.sql', 'utf8')
const rows = [...sql.matchAll(/^\s*\((\d+), '([^']+)', '([^']+)', true\)/gm)]
  .map(([, id, name, brand]) => ({ id: Number(id), name, brand }))
if (rows.length !== 128 || new Set(rows.map(row => row.id)).size !== rows.length || rows.some(row => row.id === 9)) throw Error('Review the published demo rows')

mkdirSync(root + 'docs/generated/', { recursive: true })
mkdirSync(assets + 'downloads/', { recursive: true })
writeFileSync(root + 'docs/generated/products.mjs', 'export default ' + JSON.stringify(rows) + '\n')
writeFileSync(assets + 'catalog.sql', sql)
execFileSync(process.execPath, [example + 'website/build.mjs'], {
  cwd: example,
  env: { ...process.env, NODE_ENV: 'production' },
})
const demoPlan = plan({
  table:'products', key:'id', search:['name'], return:['name','brand'],
  fragments:true, roles:['authenticated','anon']
})
writeFileSync(example + 'demo/search.sql', demoPlan.sql)
const files = [
  '.env.example', '.gitignore', 'README.md', 'index.html', 'demo/catalog.sql', 'demo/search.sql', 'demo/start.mjs', 'demo/database.mjs',
  'src/ProductMenu.tsx', 'src/main.tsx', 'src/style.css', 'src/products.ts', 'package.json',
  'package-lock.json', 'preview.png'
]
const client = root + 'sdks/javascript/'
const download = root + 'docs/generated/example/'
for (const file of ['index.mjs', 'index.d.ts']) {
  copyFileSync(client + file, root + 'packages/cli/' + file)
}
const archive = execFileSync('zip', ['-X', '-q', '-', ...files], { cwd: example })
const target = assets + 'downloads/kizunasearch-cmdk.zip'
writeFileSync(target, archive)
execFileSync('zip', ['-X', '-q', '-j', target, root + 'LICENSE'])
copyFileSync(example + 'preview.png', assets + 'cmdk.png')

const demoPath = root + 'docs/generated/catalog/'
mkdirSync(demoPath, { recursive: true })
const seed = sql.split('create index products_search')[0]
  .replace('brand text not null,', 'brand text not null,\n  price integer not null,')
  .replace('(id, name, brand, published)', '(id, name, brand, price, published)')
  .replace(/\((\d+), ('[^']+', '[^']+'), (true|false)\)/g, (_, id, label, published) =>
    '(' + id + ', ' + label + ', ' + priceFor(id) + ', ' + published + ')')
if (!seed.includes('published_products') || seed.includes('create function')) throw Error('Catalog schema changed')
const products = plan(productConfig)
writeFileSync(demoPath + 'catalog.sql', seed + 'commit;\n')
writeFileSync(demoPath + 'products.sql', products.sql)
writeFileSync(demoPath + 'products.json', JSON.stringify(products.config, null, 2) + '\n')
copyFileSync(root + 'LICENSE', demoPath + 'LICENSE')
copyFileSync(root + 'docs/shared/catalog-readme.md', demoPath + 'README.md')
writeFileSync(assets + 'downloads/kizunasearch-catalog.zip', execFileSync('zip', [
  '-X', '-q', '-', 'README.md', 'LICENSE', 'catalog.sql', 'products.sql', 'products.json',
], { cwd: demoPath }))

preparePlaces(root, assets)

const cli = root + 'packages/cli/'
const version = JSON.parse(readFileSync(cli + 'package.json', 'utf8')).version
for (const file of ['planner','snippets','client-setup','refresh','advanced','page','fragments','tiers','lifecycle','core','wasm']) {
  copyFileSync(cli + file + '.mjs', root + 'docs/generated/' + file + '.mjs')
}
writeFileSync(root + 'docs/generated/release.mjs', 'export const version = ' + JSON.stringify(version) + '\n')

const platformRoot = root + 'examples/platforms/'
const examples = {
  quick: snippets('kizunasearch_products', 'headphones'),
  full: platforms.map(item => ({
    ...item,
    setup: clientSetup(item.id),
    code: readFileSync(platformRoot + item.file, 'utf8').trimEnd(),
    native: readFileSync(platformRoot + 'supabase/' + item.file, 'utf8').trimEnd(),
  }))
}
writeFileSync(root + 'docs/generated/platforms.mjs', 'export default ' + JSON.stringify(examples) + '\n')
const bundle = assets + 'downloads/kizunasearch-platforms.zip'
const platformFiles = ['README.md', ...platforms.flatMap(p => [p.file, 'supabase/' + p.file])]
const setupFiles = []
for (const { id } of platforms) {
  const { file, source } = clientSetup(id)
  const folder = 'setup/' + id + '/'
  mkdirSync(download + folder, { recursive: true })
  writeFileSync(download + folder + file, source + '\n')
  setupFiles.push(folder + file)
}
writeFileSync(bundle, execFileSync('zip', ['-X', '-q', '-', ...platformFiles], { cwd: platformRoot }))
execFileSync('zip', ['-X', '-q', bundle, ...setupFiles], { cwd: download })
execFileSync('zip', ['-X', '-q', '-j', bundle, root + 'LICENSE'])

copyFileSync(root + 'skills/kizunasearch/SKILL.md', cli + 'SKILL.md')
const manual = pages.map(({slug,label}) => {
  const markdown = manualPage(readFileSync(root + 'docs/site/' + slug + '.md', 'utf8'), { ...examples, catalog: rows }, slug)
  return {slug,title:markdown.match(/^# (.+)$/m)?.[1] ?? label,markdown}
})
writeFileSync(cli + 'manual.json', JSON.stringify(manual) + '\n')

const skillFiles = prepareSkill(manual, JSON.parse(readFileSync(cli + 'package.json', 'utf8')).version, process.argv.includes('--write-skill'))
// Skill discovery caches the ZIP digest. Keep checkout times and file modes out of it.
const skillStage = root + 'docs/generated/agent-skill/'
const zipEpoch = Date.UTC(1980, 0, 1) / 1000
for (const name of skillFiles) {
  const staged = skillStage + name
  mkdirSync(dirname(staged), { recursive: true })
  copyFileSync(root + 'skills/kizunasearch/' + name, staged)
  chmodSync(staged, 0o644)
  utimesSync(staged, zipEpoch, zipEpoch)
}
writeFileSync(assets + 'downloads/kizunasearch-skill.zip',
  execFileSync('zip', ['-X', '-0', '-q', '-', ...skillFiles], {
    cwd: skillStage, env: { ...process.env, TZ: 'UTC' },
  }))
