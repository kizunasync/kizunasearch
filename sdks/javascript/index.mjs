function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// PostgreSQL counts code points. JavaScript slices use UTF-16 offsets.
function advance(text, offset, count) {
  if (count > text.length - offset) return -1
  for (let i = 0; i < count; i++) {
    if (offset >= text.length) return -1
    offset += text.codePointAt(offset) > 0xffff ? 2 : 1
  }
  return offset
}

function walkRanges(text, positions, output) {
  if (!Array.isArray(positions) || typeof text !== 'string') return false
  let point = 0
  let offset = 0
  for (const pair of positions) {
    if (!Array.isArray(pair) || pair.length !== 2) return false
    const [start, length] = pair
    if (!Number.isSafeInteger(start) || start < 0 ||
        !Number.isSafeInteger(length) || length < 1) return false
    const overlap = Math.max(0, point - start)
    if (overlap) {
      // PGroonga can match both キロ and メートル in ㌖. Only the suffix past that character is new.
      if (length < overlap) return false
      const last = [...text.slice(Math.max(0, offset - 2), offset)].at(-1)
      if ([...last.normalize('NFKC')].length < 2) return false
      if (length === overlap) continue
    }
    const from = overlap ? offset : advance(text, offset, start - point)
    if (from < 0) return false
    const to = advance(text, from, length - overlap)
    if (to < 0) return false
    if (output) {
      if (from > offset) output.push({ text: text.slice(offset, from), matched: false })
      if (overlap) output.at(-1).text += text.slice(from, to)
      else output.push({ text: text.slice(from, to), matched: true })
    }
    offset = to
    point = start + length
  }
  if (offset < text.length) output?.push({ text: text.slice(offset), matched: false })
  return true
}

function isHit(hit) {
  return (
    typeof hit?.id === 'string' &&
    Number.isFinite(hit.score) &&
    (hit.distance_m == null || (Number.isFinite(hit.distance_m) && hit.distance_m >= 0)) &&
    object(hit.fields) &&
    object(hit.positions) &&
    Object.entries(hit.positions).every(([field, ranges]) =>
      Object.hasOwn(hit.fields, field) && walkRanges(hit.fields[field] ?? '', ranges)) &&
    (hit.missing === undefined ||
      (Array.isArray(hit.missing) &&
        hit.missing.every(word => typeof word === 'string')))
  )
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function isFacet(facet) {
  return typeof facet?.truncated === 'boolean' && Array.isArray(facet.values) &&
    facet.values.every(bucket => object(bucket) && Object.hasOwn(bucket, 'value') && count(bucket.count))
}

function isPage(data) {
  return object(data) && count(data.total) && count(data.groups) &&
    (data.count_scope === 'matches' || data.count_scope === 'candidates') &&
    object(data.facets) && Object.values(data.facets).every(isFacet)
}

async function request(client, rpc, query, params, paged) {
  const { field, comparison, options, signal, page = {} } = params
  signal?.throwIfAborted()
  if (typeof query !== 'string' || advance(query, 0, 81) !== -1) {
    throw new TypeError('Queries can contain up to 80 characters.')
  }

  const args = { q: query }
  if (field != null) args.search_field = field
  if (comparison != null) args.comparison = comparison
  if (options != null) args.options = options
  if (paged) args.page = page

  const pending = client.rpc(rpc, args)
  const result = await (signal && typeof pending?.abortSignal === 'function'
    ? pending.abortSignal(signal) : pending)
  signal?.throwIfAborted()
  if (result?.error) throw result.error

  const data = result?.data
  const hits = paged ? data?.hits : data
  if (!Array.isArray(hits) || !hits.every(isHit) || (paged && !isPage(data))) {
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
  const output = []
  if (!walkRanges(text, positions, output)) throw new RangeError('Invalid highlight range.')
  return output
}
