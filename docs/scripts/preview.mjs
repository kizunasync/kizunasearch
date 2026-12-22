import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { demoApi } from './demo-api.mjs'
import { placesEndpoint } from '../api/places.js'
import { localEncoder } from './embed.mjs'
import { catalogEndpoint } from '../api/catalog.js'

const dist = process.env.KIZUNASEARCH_PREVIEW_DIST || fileURLToPath(new URL('../.vitepress/dist/', import.meta.url))
let serve = demoApi()
if (process.argv.includes('--database')) {
  const { startFixture } = await import('../../examples/cmdk/demo/database.mjs')
  const { target } = await startFixture(
    await readFile(new URL('../generated/catalog/catalog.sql', import.meta.url), 'utf8'),
    await readFile(new URL('../generated/catalog/products-tuned.sql', import.meta.url), 'utf8'),
    await readFile(new URL('../generated/places/places.sql', import.meta.url), 'utf8'),
    await readFile(new URL('../generated/places/search.sql', import.meta.url), 'utf8'),
  )
  const database = { url: target, headers: {} }
  serve = demoApi(
    catalogEndpoint({ ...database, fullTolerance: true }),
    placesEndpoint(database, localEncoder(
      process.env.KIZUNASEARCH_MODEL_PYTHON, process.env.KIZUNASEARCH_MODEL_DIR,
    )),
  )
  console.log('Using a disposable Supabase Postgres catalog.')
}

const { redirects } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
const types = {html:'text/html',js:'application/javascript',css:'text/css',json:'application/json',md:'text/markdown',
  jpg:'image/jpeg',png:'image/png',gif:'image/gif',svg:'image/svg+xml',woff2:'font/woff2',xml:'application/xml',zip:'application/zip'}
const server = createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  try {
    const { pathname: path, search } = new URL(req.url, 'http://localhost')
    const redirect = redirects.find(route => route.source === path)
    if (redirect) return res.writeHead(308, { Location: redirect.destination + search }).end()
    await serve(req, res, async () => {
      if (!/^\/[a-z0-9_@./-]*$/i.test(path) || path.includes('..')) return res.writeHead(404).end()
      const file = path === '/' ? '/index.html' : extname(path) ? path : path + '.html'
      const data = await readFile(join(dist, file))
      res.setHeader('Content-Type',types[extname(file).slice(1)] ?? 'text/plain')
      res.end(data)
    })
  } catch (e) { res.writeHead(e.code==='ENOENT' ? 404 : 400).end() }
})
const port = Number(process.env.KIZUNASEARCH_PREVIEW_PORT || 64420)
server.listen(port, '127.0.0.1', () => console.log('KizunaSearch preview at http://127.0.0.1:' + port + '/'))
