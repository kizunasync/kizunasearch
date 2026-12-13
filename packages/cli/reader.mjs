import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

async function load(name) {
  return JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'))
}

function render({ id, title }, content) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | KizunaSearch</title>
<script src="/assets/appearance.js"></script><link rel="stylesheet" href="/assets/appearance.css">
<link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="/assets/reader.css">
<script type="module" src="/assets/reader.js"></script>
</head>
<body>
<nav><img src="/mark.svg" alt=""><a href="/intro">KizunaSearch</a>
<a href="/studio">Open Studio</a><a href="/manual">All guides</a>
<a href="/${id}.md">Markdown</a><ks-appearance></ks-appearance></nav>
<article>${content}</article>
</body>
</html>`
}

async function reader(origin) {
  const [{ index, book, assets }, manual, { version }] = await Promise.all([
    load('studio/book.json'), load('manual.json'), load('package.json'),
  ])
  const documents = new Map(manual.map(item => [item.slug, item.markdown]))
  const pages = index.map(({ slug: id, title, section, headings }) => {
    const url = origin + '/' + id
    return {
      id, title, url, section, status: 'alpha', source: url + '.md',
      sha256: createHash('sha256').update(documents.get(id)).digest('hex'),
      sections: headings.map(h => ({ title: h.title, url: url + '#' + h.hash })),
    }
  })
  const menu = pages.map((p, i) =>
    (pages[i - 1]?.section === p.section ? '' : '<h2>' + p.section + '</h2>') +
    '<p><a href="/' + p.id + '">' + p.title + '</a></p>').join('')
  const routes = new Map([
    ['manual', ['text/html', render(pages[0], '<h1>Offline guides</h1><p>KizunaSearch ' + version + '</p>' + menu)]],
    ['docs/index.json', ['application/json', JSON.stringify({ version, pages })]],
    ['llms.txt', ['text/plain', pages.map(p => '- [' + p.title + '](' + p.source + ')').join('\n')]],
    ['llms-full.txt', ['text/plain', Array.from(documents.values()).join('\n---\n')]],
  ])
  for (const page of pages) {
    routes.set(page.id, ['text/html', render(page, book[page.id])])
    routes.set(page.id + '.md', ['text/markdown', documents.get(page.id)])
  }
  return async path => {
    if (routes.has(path)) return routes.get(path)
    if (path === 'demos/cmdk') path += '.html'
    if (!assets.includes(path)) return
    const mime = { html: 'text/html', js: 'application/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', zip: 'application/zip' }
    return [mime[path.split('.').pop()], await readFile(new URL('studio/' + path, import.meta.url))]
  }
}

export function offlineDocs(origin) {
  let current
  return async path => {
    current ??= reader(origin)
    return (await current)(path)
  }
}
