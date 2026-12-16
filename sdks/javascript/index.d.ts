export type Hit<T> = {
  id: string
  fields: T
  positions: Partial<Record<keyof T, [number, number][]>>
  score: number
  distance_m?: number | null
  missing?: string[]
}

export type SearchTuning = {
  matching?: 'fill' | 'best' | 'all' | 'drop'
  prefix?: boolean | 'last'
  full_tolerance?: boolean
  min_len_one_typo?: number
  min_len_two_typos?: number
  /** @deprecated Use min_len_one_typo. */
  min_len_1typo?: number
  /** @deprecated Use min_len_two_typos. */
  min_len_2typo?: number
  max_typos?: 0 | 1 | 2
  numeric_typos?: boolean
  typo_tokens_threshold?: number
  drop_tokens_threshold?: number
  drop_tokens_mode?: 'right_to_left' | 'left_to_right' | 'both_sides'
  split_join?: 'off' | 'fallback' | 'always'
  punctuation?: 'join' | 'split' | 'keep'
  accents?: 'fold' | 'preserve'
  operators?: boolean
  highlights?: 'literal' | 'token' | 'off'
  tie_break?: 'asc' | 'desc'
  max_candidates?: number
  fields?: Record<string, {
    prefix?: boolean | 'last'
    full_tolerance?: boolean
    max_typos?: 0 | 1 | 2
  }>
}

export type SearchOptions = {
  mode?: 'lexical' | 'semantic' | 'hybrid'
  embedding?: number[]
  lat?: number
  lng?: number
  radius_m?: number
  sort?: 'distance' | 'relevance'
  viewport?: { west: number; east: number; north: number; south: number }
  filters?: Record<string, unknown>
  max_gap?: number
  typo_tolerance?: boolean
  prefix?: boolean | 'last'
  matching?: 'fill' | 'best' | 'all' | 'drop'
  tuning?: SearchTuning
  ranges?: Record<string, { gte?: number | string; lte?: number | string }>
}

export type Search = {
  field?: string
  comparison?: 'match' | 'lt' | 'lte' | 'gt' | 'gte'
  options?: SearchOptions
  signal?: AbortSignal
}

export type PageOptions = {
  limit?: number
  facets?: string[]
  group_by?: string
  sort_by?: string
  descending?: boolean
  cursor?: string
}

export type PageRequest = Omit<Search, 'options'> & {
  options?: Omit<SearchOptions, 'mode'> & {
    mode?: SearchOptions['mode'] | 'browse'
  }
  page?: PageOptions
}

export type Facet = {
  truncated: boolean
  values: { value: unknown; count: number }[]
}

export type Page<T> = {
  hits: Hit<T>[]
  total: number
  groups: number
  count_scope: 'matches' | 'candidates'
  next_cursor: string | null
  facets: Record<string, Facet>
}

export type SearchTable<T> = {
  search(query: string, params?: Search): Promise<Hit<T>[]>
  page(query: string, params?: PageRequest): Promise<Page<T>>
}

export function withSearch<Args extends unknown[]>(client: {
  rpc: (...args: Args) => PromiseLike<{ data: unknown; error: unknown }>
}): {
  from<T = Record<string, unknown>>(table: string): SearchTable<T>
}

export function segments(
  text: string,
  positions?: [number, number][],
): { text: string; matched: boolean }[]
