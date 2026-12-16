import { search } from '../shared/search.mjs'

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Use POST to search the demo catalog.' })
  }

  const { q, brand = '', fuzzy = true, full = false } = req.body ?? {}
  if (Object.keys(req.body ?? {}).some(key => !['q', 'brand', 'fuzzy', 'full'].includes(key)) ||
      typeof q !== 'string' || q.length > 80 || q.includes('\u0000') || typeof brand !== 'string' ||
      brand.length > 30 || typeof fuzzy !== 'boolean' || typeof full !== 'boolean') {
    return res.status(400).json({ error: 'Enter a query of up to 80 characters and a valid brand.' })
  }
  return res.status(200).json(search(q, brand, fuzzy, full))
}
