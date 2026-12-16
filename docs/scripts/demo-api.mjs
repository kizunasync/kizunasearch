import search from '../api/search.js'
import catalog from '../api/catalog.js'
import places from '../api/places.js'

export function demoApi(products = catalog, cafes = places) {
  const routes = new Map([['/api/search', search], ['/api/catalog', products], ['/api/places', cafes]])
  return async (req, res, next) => {
    const handler = routes.get(new URL(req.url, 'http://localhost').pathname)
    if (!handler) return next()

    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 8192) return res.writeHead(413).end()
    }
    try {
      req.body = JSON.parse(body || '{}')
    } catch {
      return res.writeHead(400).end()
    }
    res.status = code => {
      res.statusCode = code
      return res
    }
    res.json = data => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(data))
    }
    return handler(req, res)
  }
}
