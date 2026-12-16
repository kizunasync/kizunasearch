import { publicCatalogPage } from '../shared/public-results.mjs'
import { pageRequest, samplePage, validate } from '../shared/product-page.mjs'

export function catalogEndpoint(database) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return res.status(405).json({ error: 'Use POST for the product example.' })
    }
    if (!validate(req.body)) return res.status(400).json({ error: 'Check the catalog filters.' })
    if (!database || (req.body.full && !database.fullTolerance) || req.body.cursor?.startsWith('sample:')) {
      if (req.body.cursor && !req.body.cursor.startsWith('sample:')) {
        return res.status(409).json({ error: 'Restart the search after changing the data source.' })
      }
      return res.status(200).json({ source: 'sample', page: samplePage(req.body) })
    }

    const request = pageRequest(req.body)
    try {
      const response = await fetch(database.url + '/rpc/kizunasearch_products_page', {
        method: 'POST',
        headers: { ...database.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
      })
      if (!response.ok) {
        const status = [400, 401, 403].includes(response.status) ? response.status : 503
        return res.status(status).json({ error: 'The sample database rejected this request.' })
      }
      const page = publicCatalogPage(await response.json())
      return res.status(200).json({ source: 'postgres', tuned: Boolean(database.fullTolerance), page })
    } catch {
      return res.status(503).json({ error: 'The sample database is unavailable.' })
    }
  }
}

const url = process.env.KIZUNASEARCH_DEMO_URL
const key = process.env.KIZUNASEARCH_DEMO_PUBLISHABLE_KEY
const hosted = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) && /^sb_publishable_[a-z0-9_-]+$/i.test(key)
export default catalogEndpoint(hosted ? { url: url + '/rest/v1', headers: { apikey: key },
  fullTolerance: process.env.KIZUNASEARCH_DEMO_FULL_TOLERANCE === 'true' } : null)
