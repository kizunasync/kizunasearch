import catalog from '../generated/products.mjs'

export const suggestions = [
  ['wispeker', 'head phones', 'piano', 'vinyl'],
  ['hdpones', 'wir phones', 'cassette', 'mic'],
  ['turntble', 'bass guitar', 'mixer', 'drum'],
  ['wir less', 'podcast', 'mic stand', 'DJ'],
  ['heapones', 'reverb', 'synth', 'radio'],
  ['headpones', 'recorder', 'XLR', 'speaker']
]

const lower = text => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
const brands = [...new Set(catalog.map(p => p.brand))].sort()
const products = catalog.map(product => ({
  product,
  name: lower(product.name),
  words: [...product.name.matchAll(/\S+/g)].map(m => ({ word: lower(m[0]), start: m.index }))
}))

function mergeRanges(parts) {
  const ranges = []
  for (const [start, end] of parts.sort(([a], [b]) => a - b)) {
    const last = ranges.at(-1)
    if (last && start <= last[1]) last[1] = Math.max(end, last[1])
    else ranges.push([start, end])
  }
  return ranges
}

// Trace the least-cost edit path so that skipped and substituted letters stay unmarked.
function align(word, term, offset) {
  const cost = [Array.from({length:term.length + 1}, (_, i) => i)]
  const swap = (i, j) => i >= 2 && j >= 2 && word[i-1] === term[j-2] && word[i-2] === term[j-1]
  for (let i = 1; i <= word.length; i++) {
    const row = [i]
    for (let j = 1; j <= term.length; j++) {
      row[j] = Math.min(row[j-1] + 1, cost[i-1][j] + 1,
        cost[i-1][j-1] + Number(word[i-1] !== term[j-1]),
        swap(i, j) ? cost[i-2][j-2] + 1 : Infinity)
    }
    cost.push(row)
  }
  let i = word.length, j = term.length
  const edits = cost[i][j]
  const parts = []
  while (i && j) {
    if (word[i-1] === term[j-1]) {
      parts.push([offset+i-1, offset+i])
      i--; j--
    } else if (swap(i, j) && cost[i][j] === cost[i-2][j-2] + 1) {
      parts.push([offset+i-2, offset+i])
      i -= 2; j -= 2
    } else if (cost[i][j] === cost[i-1][j] + 1) i--
    else if (cost[i][j] === cost[i][j-1] + 1) j--
    else { i--; j-- }
  }
  return { edits, parts: mergeRanges(parts) }
}

function omittedLetters(word, term, start) {
  const gaps = word.length - term.length
  if (term.length < 5 || gaps < 1 || gaps > 3 || term.length * 3 < word.length * 2 ||
      word[0] !== term[0] || word.at(-1) !== term.at(-1)) return
  const { edits, parts } = align(word, term, start)
  if (edits === gaps && parts.some(([a,b]) => b - a >= 3)) return parts
}

function match({word, start}, term, prefix, fuzzy, multi) {
  const literal = (score, pos) => ({ score, parts: [[pos, pos + term.length]] })
  if (word === term) return literal(10, start)
  if ((prefix || (multi && fuzzy && term.length >= 2)) && word.startsWith(term)) return literal(8, start)
  if (!fuzzy || term.length < 4) return
  if (multi && word.endsWith(term)) return literal(7, start + word.length - term.length)
  const budget = term.length >= 8 ? 2 : 1
  if (Math.abs(word.length - term.length) <= budget) {
    const { edits, parts } = align(word, term, start)
    if (edits <= budget) return { score: 7 - edits, parts }
  }
  const sparse = omittedLetters(word, term, start)
  if (sparse) return { score: 4, parts: sparse }
  if (prefix && term.length >= 5 && term.length < word.length) {
    for (const length of [term.length+1, term.length, term.length-1]) {
      const { edits, parts } = align(word.slice(0,length), term, start)
      if (edits <= 1) return { score: 3, parts }
    }
  }
}

function scoreTerms(words, terms, fuzzy) {
  const selected = []
  for (const [index, term] of terms.entries()) {
    const best = words.map(word => match(word, term, index === terms.length - 1, fuzzy, terms.length > 1))
      .filter(Boolean).sort((a,b) => b.score - a.score)[0]
    if (!best) return
    selected.push(best)
  }
  return { score: selected.reduce((n, m) => n + m.score, 0),
    name_ranges: mergeRanges(selected.flatMap(m => m.parts)) }
}

function compact(words, term) {
  for (let i = 1; i < words.length; i++) {
    const left = words[i-1], right = words[i]
    for (let n = Math.min(term.length - 2, left.word.length); n >= 2; n--) {
      if (!left.word.startsWith(term.slice(0,n))) continue
      const tail = term.slice(n)
      const parts = right.word.startsWith(tail) ? [[right.start, right.start+tail.length]]
        : omittedLetters(right.word, tail, right.start)
      if (parts) return { score: 7, compact: true, name_ranges: [[left.start,left.start+n], ...parts] }
    }
  }
}

function scoreProduct({ product, words }, terms, fuzzy) {
  let result = scoreTerms(words, terms, fuzzy)
  if (fuzzy && terms.length === 1 && (!result || result.score < 7)) {
    result = compact(words, terms[0]) ?? result
  }
  if (fuzzy && !result) {
    for (let i=1; i<terms.length; i++) {
      const merged = terms[i-1] + terms[i]
      if (merged.length < 4) continue
      result = scoreTerms(words, [...terms.slice(0,i-1), merged, ...terms.slice(i+1)], true)
      if (result) { result.score--; break }
    }
  }
  if (result) return { ...product, ...result }
}

// Keep adjacent occurrences separate so the UI can mark both s characters in Wireless.
export function withFullTolerance(text, hits, eligible = () => true) {
  const query = lower(text).trim()
  if (!query) return hits
  const remaining = new Map(hits.map(hit => [hit.id, hit]))
  const literal = []
  for (const { product, name } of products) {
    const ranges = []
    for (let i = name.indexOf(query); i !== -1; i = name.indexOf(query, i + query.length)) {
      ranges.push([i, i + query.length])
    }
    if (!ranges.length) continue
    const score = remaining.get(product.id)?.score ?? 1
    literal.push({ ...product, score, name_ranges: ranges })
    remaining.delete(product.id)
  }
  if (query.length > 2) literal.sort((a, b) => b.score - a.score)
  const matches = [...literal, ...remaining.values()]
  if (matches.some(eligible)) return matches

  // Choose the fallback after checking filters, before counting or slicing a page.
  const letters = new Set(query.match(/[\p{L}\p{N}]/gu))
  if (!letters.size) return matches
  const fallback = []
  for (const { product, name } of products) {
    const shared = new Set()
    const ranges = []
    for (let i = 0; i < name.length; i++) {
      if (!letters.has(name[i])) continue
      shared.add(name[i])
      ranges.push([i, i + 1])
    }
    if (ranges.length) fallback.push({ ...product, score: shared.size, name_ranges: ranges })
  }
  return fallback.sort((a, b) =>
    b.score - a.score || b.name_ranges.length - a.name_ranges.length || a.id - b.id)
}

export function search(text, brand = '', fuzzy = true, full = false, withinPrice = () => true) {
  const terms = lower(text).trim().split(/\s+/).filter(Boolean)
  const scored = products.map(product => scoreProduct(product, terms, fuzzy))
    .filter(Boolean).sort((a, b) => b.score - a.score || a.id - b.id)
  const normal = scored.some(hit => hit.compact) ? scored.filter(hit => hit.score >= 7) : scored
  const eligible = p => (!brand || p.brand === brand) && withinPrice(p)
  const candidates = full ? withFullTolerance(text, normal, eligible) : normal
  const hits = candidates.filter(eligible)
    .map(({compact, ...hit}) => hit)
  return { hits, brands, total: hits.length, unfiltered: candidates.length }
}
