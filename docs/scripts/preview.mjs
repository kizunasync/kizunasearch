import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import handler from '../api/search.js'
import placeHandler, { placesEndpoint } from '../api/places.js'
import { localEncoder } from './embed.mjs'
import catalog, { catalogEndpoint } from '../api/catalog.js'

let products = catalog
let cafes = placeHandler
if (process.argv.includes('--database')) {
  const { startFixture } = await import('../../examples/cmdk/demo/database.mjs')
  const { target } = await startFixture(
    await readFile(new URL('../generated/catalog/catalog.sql', import.meta.url), 'utf8'),
    await readFile(new URL('../generated/catalog/products.sql', import.meta.url), 'utf8'),
    await readFile(new URL('../generated/places/places.sql', import.meta.url), 'utf8'),
    await readFile(new URL('../generated/places/search.sql', import.meta.url), 'utf8'),
  )
  const database = { url: target, headers: {} }
  products = catalogEndpoint(database)
  cafes = placesEndpoint(database, localEncoder(
    process.env.KIZUNASEARCH_MODEL_PYTHON, process.env.KIZUNASEARCH_MODEL_DIR,
  ))
  console.log('Using a disposable Supabase Postgres catalog.')
}

const { redirects } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
const endpoints = new Map([['/api/search', handler], ['/api/catalog', products], ['/api/places', cafes]])
const types = {html:'text/html',js:'application/javascript',css:'text/css',json:'application/json',md:'text/markdown',
  jpg:'image/jpeg',png:'image/png',gif:'image/gif',svg:'image/svg+xml',woff2:'font/woff2',xml:'application/xml',zip:'application/zip'}
const server = createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  try {
    const { pathname: path, search } = new URL(req.url, 'http://localhost')
    const redirect = redirects.find(route => route.source === path)
    if (redirect) return res.writeHead(308, { Location: redirect.destination + search }).end()
    if (endpoints.has(path)) {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length>8192) return res.writeHead(413).end()
      }
      req.body = JSON.parse(body || '{}')
      res.status = code => {res.statusCode = code;return res}
      res.json = data => { res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data)) }
      return endpoints.get(path)(req, res)
    }
    if (!/^\/[a-z0-9_@./-]*$/i.test(path) || path.includes('..')) return res.writeHead(404).end()
    const file = path === '/' ? '/index.html' : extname(path) ? path : path + '.html'
    const data = await readFile(new URL('../.vitepress/dist'+file,import.meta.url))
    res.setHeader('Content-Type',types[extname(file).slice(1)] ?? 'text/plain')
    res.end(data)
  } catch (e) { res.writeHead(e.code==='ENOENT' ? 404 : 400).end() }
})
const port = Number(process.env.KIZUNASEARCH_PREVIEW_PORT || 64420)
server.listen(port, '127.0.0.1', () => console.log('KizunaSearch preview at http://127.0.0.1:' + port + '/'))
