import React, { useState } from 'react'
import { withSearch } from 'kizunasearch'

export default function Products({ supabase }) {
  const [query, setQuery] = useState('headphones')
  const [hits, setHits] = useState(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  async function search() {
    if (loading || !query.trim()) return

    setLoading(true)
    setFailed(false)
    setHits(null)

    try {
      const data = await withSearch(supabase).from('products').search(query.trim())
      setHits(data)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    void search()
  }

  return (
    <form onSubmit={submit}>
      <label>
        Product
        <input
          value={query}
          maxLength={80}
          disabled={loading}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <button disabled={loading || !query.trim()}>
        {loading ? 'Searching…' : 'Search'}
      </button>
      {failed && <p role="alert">Search failed. Try again.</p>}
      {!loading && !failed && hits?.length === 0 && (
        <p role="status">Try a different product name.</p>
      )}
      <ul>
        {hits?.map(({ id, fields }) => (
          <li key={id}>{fields.name ?? id}</li>
        ))}
      </ul>
    </form>
  )
}
