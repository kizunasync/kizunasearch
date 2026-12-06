import { publicPlaces } from '../shared/public-results.mjs'
import embeddings from '../shared/vectors.json' with { type: 'json' }
import { placeOptions, samplePlaces, validPlace } from '../shared/places.mjs'

export function placesEndpoint(database, embed) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return res.status(405).json({ error: 'Send a POST request.' })
    }
    const input = req.body
    if (!validPlace(input)) return res.status(400).json({ error: 'Check the phrase, radius and location.' })
    if (!database) return res.status(200).json(samplePlaces(input))
    try {
      const query = input.query.trim()
      const options = placeOptions(input)
      if (input.mode !== 'lexical') {
        const key = query.toLowerCase()
        const vector = Object.hasOwn(embeddings.queries, key) ? embeddings.queries[key] : await embed?.(query)
        if (vector?.length === 384 && vector.every(Number.isFinite)) options.embedding = vector
        else options.mode = 'lexical'
      }
      const response = await fetch(database.url + '/rpc/kizunasearch_places', {
        method: 'POST',
        headers: { ...database.headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query, options }),
        redirect: 'error', signal: AbortSignal.timeout(4500),
      })
      if (!response.ok) {
        const status = [400, 401, 403].includes(response.status) ? response.status : 503
        return res.status(status).json({ error: 'The sample database rejected this request.' })
      }
      const hits = publicPlaces(await response.json())
      return res.status(200).json({ hits, source: 'postgres', mode: options.mode })
    } catch {
      return res.status(503).json({ error: 'The sample database is unavailable.' })
    }
  }
}

const url = process.env.KIZUNASEARCH_DEMO_URL
const key = process.env.KIZUNASEARCH_DEMO_PUBLISHABLE_KEY
const hosted = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) && /^sb_publishable_[a-z0-9_-]+$/i.test(key)
export default placesEndpoint(hosted ? { url: url + '/rest/v1', headers: { apikey: key } } : null)
