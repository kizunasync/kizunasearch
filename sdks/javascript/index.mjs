function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isHit(hit) {
  return (
    typeof hit?.id === 'string' &&
    object(hit.fields) &&
    object(hit.positions) &&
    Object.values(hit.positions).every(Array.isArray) &&
    (hit.missing === undefined ||
      (Array.isArray(hit.missing) &&
        hit.missing.every(word => typeof word === 'string')))
  )
}

async function request(client, rpc, query, params, paged) {
  const { field, comparison, options, signal, page = {} } = params
  signal?.throwIfAborted()
  if (typeof query !== 'string' || Array.from(query).length > 80) {
    throw new TypeError('Queries can contain up to 80 characters.')
  }

  const args = { q: query }
  if (field != null) args.search_field = field
  if (comparison != null) args.comparison = comparison
  if (options != null) args.options = options
  if (paged) args.page = page

  const pending = client.rpc(rpc, args)
  const result = await (signal ? pending.abortSignal(signal) : pending)
  signal?.throwIfAborted()
  if (result?.error) throw result.error

  const data = result?.data
  const hits = paged ? data?.hits : data
  if (!Array.isArray(hits) || !hits.every(isHit)) {
    throw new Error(
      paged ? 'Unexpected page response.' : 'Unexpected search response.',
    )
  }
  if (paged && data.next_cursor !== null && typeof data.next_cursor !== 'string') {
    throw new Error('Unexpected page cursor.')
  }
  return data
}

export function withSearch(client) {
  if (typeof client?.rpc !== 'function') {
    throw new TypeError('Pass your Supabase client to withSearch().')
  }

  return {
    from(table) {
      if (typeof table !== 'string' || !/^[a-z][a-z0-9_]{0,37}$/.test(table)) {
        throw new TypeError('Invalid table name.')
      }
      const rpc = 'kizunasearch_' + table
      return {
        search(query, params = {}) {
          return request(client, rpc, query, params, false)
        },
        page(query, params = {}) {
          return request(client, rpc + '_page', query, params, true)
        },
      }
    },
  }
}

export function segments(text, positions = []) {
  const chars = Array.from(text)
  const output = []
  let offset = 0

  for (const [start, length] of positions) {
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(length) ||
      start < offset ||
      length < 1 ||
      start + length > chars.length
    ) {
      throw new RangeError('Invalid highlight range.')
    }
    if (start > offset) {
      output.push({ text: chars.slice(offset, start).join(''), matched: false })
    }
    output.push({
      text: chars.slice(start, start + length).join(''),
      matched: true,
    })
    offset = start + length
  }

  if (offset < chars.length) {
    output.push({ text: chars.slice(offset).join(''), matched: false })
  }
  return output
}
