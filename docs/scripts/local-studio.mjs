import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createMarkdownRenderer, disposeMdItInstance } from 'vitepress'
import { pages } from '../navigation.mjs'

const target = '../packages/cli/studio'
const planner = resolve('generated/wasm.mjs')
await build({
  root: 'local',
  publicDir: false,
  plugins: [vue({ template: { transformAssetUrls: false, compilerOptions: { isCustomElement: tag => tag === 'ks-appearance' } } })],
  build: {
    outDir: '../' + target,
    emptyOutDir: false,
    rolldownOptions: {
      input: { index: resolve('local/index.html'), reader: resolve('local/reader.js') },
      external: [planner],
      output: {
        paths: { [planner]: './assets/wasm.js' },
        entryFileNames: chunk => chunk.name === 'reader' ? 'assets/reader.js' : 'assets/studio.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
const shell = target + '/index.html'
const head = '<script src="/assets/appearance.js"></script><link rel="stylesheet" href="/assets/appearance.css">'
await writeFile(shell, (await readFile(shell, 'utf8')).replace('<head>', '<head>' + head))
await copyFile('site/public/mark.svg', target + '/mark.svg')

const manual = JSON.parse(await readFile('../packages/cli/manual.json', 'utf8'))
const source = process.cwd() + '/site'
const md = await createMarkdownRenderer(source, {
  html: false,
  preWrapper: false,
  highlight: text => md.utils.escapeHtml(text),
})
const renderText = md.renderer.rules.text
md.renderer.rules.text = (...args) => renderText(...args)
  .replace(/&lt;mark&gt;([A-Za-z]+)&lt;\/mark&gt;/g, '<mark>$1</mark>')
const book = {}
const assets = new Set(['assets/appearance.js', 'assets/appearance.css', 'demos/cmdk.js', 'demos/cmdk.css', 'demos/cmdk.html'])
const index = []
for (const { slug, title, markdown } of manual) {
  const relativePath = slug + '.md'
  const html = md.render(markdown, { cleanUrls: true, path: source + '/' + relativePath, relativePath })
  for (const [, path] of html.matchAll(/(?:href|src)="\/(images\/[\w-]+\.jpg|cmdk\.png|downloads\/kizunasearch-[a-z]+\.zip)"/g)) {
    assets.add(path)
  }
  const sections = [...html.matchAll(/<h[23] id="([^"]+)"/g)]
  const headings = [...markdown.matchAll(/^#{2,3} (.+)$/gm)]
  if (sections.length !== headings.length) throw Error('Heading mismatch on ' + slug)
  book[slug] = html.replace(
    /<p><strong>(Initialize Supabase in [^<]+)<\/strong><\/p>\s*((?:<p>.*?<\/p>\s*)?<pre>[\s\S]*?<\/pre>)/g,
    '<details><summary>$1</summary>$2</details>',
  )
  index.push({
    slug, title,
    section: pages.find(item => item.slug === slug).section,
    headings: headings.map(([_, title], i) => ({ title, hash: sections[i][1] })),
  })
}
await disposeMdItInstance()
for (const path of assets) {
  if (path.includes('/')) await mkdir(target + '/' + path.split('/')[0], { recursive: true })
  await copyFile('site/public/' + path, target + '/' + path)
}
await copyFile('local/reader.css', target + '/assets/reader.css')
await writeFile(target + '/book.json', JSON.stringify({ index, book, assets: [...assets] }))
