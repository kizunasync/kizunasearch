import { build } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import products from '../../../docs/generated/products.mjs'
import { origin } from '../../../docs/navigation.mjs'
import { organization } from '../../../docs/shared/organization.mjs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = fileURLToPath(new URL('../../../docs/site/public/demos/', import.meta.url))

await build({
  root,
  mode: 'production',
  configFile: false,
  envDir: false,
  publicDir: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: output,
    emptyOutDir: false,
    lib: {
      entry: root + 'website/catalog.tsx',
      formats: ['es'],
      fileName: () => 'cmdk.js',
      cssFileName: 'cmdk',
    },
  },
})

const htmlText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const description = 'Search ' + products.length + ' audio products with cmdk and KizunaSearch. Try misspellings, see which letters match and choose a product with the keyboard.'
const structured = {
  '@context': 'https://schema.org',
  '@graph': [organization, {
    '@type': 'WebApplication',
    name: 'KizunaSearch command palette',
    description,
    url: origin + '/demos/cmdk',
    image: origin + '/cmdk.png',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
    publisher: { '@id': organization['@id'] },
  }],
}
const values = {
  origin,
  count: products.length,
  description: htmlText(description),
  structured: JSON.stringify(structured).replaceAll('<', '\\u003c'),
  inventory: products.map(({ name, brand }) =>
    '<li><span class="product-label">' + htmlText(name) + '<small>' + htmlText(brand) + '</small></span></li>',
  ).join('\n'),
}
const template = await readFile(root + 'website/index.html', 'utf8')
const html = template.replace(/\{\{(\w+)\}\}/g, (_, field) => {
  if (!Object.hasOwn(values, field)) throw Error('Missing catalog field ' + field)
  return values[field]
})
await writeFile(output + 'cmdk.html', html)
