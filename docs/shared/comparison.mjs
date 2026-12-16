export const guide = 'https://supabase.com/docs/guides/database/full-text-search'
export const textSearch = 'https://supabase.com/docs/reference/javascript/textsearch'
const controls = 'https://www.postgresql.org/docs/current/textsearch-controls.html'
const access = 'https://supabase.com/docs/guides/database/postgres/row-level-security'
const dataApi = 'https://supabase.com/docs/reference/javascript/select'
const spatial = 'https://supabase.com/docs/guides/database/extensions/postgis'
const hybrid = 'https://supabase.com/docs/guides/ai/hybrid-search'
const trigrams = 'https://www.postgresql.org/docs/current/pgtrgm.html'

export const support = {
  included: 'Included',
  configure: 'Requires setup',
  custom: 'Custom work',
  different: 'Different behavior',
}

const included = text => ({ kind: 'included', text })
const configure = text => ({ kind: 'configure', text })
const custom = text => ({ kind: 'custom', text })
const different = text => ({ kind: 'different', text })

function row(id, name, basic, sdk, note, link, source = guide) {
  return { id, name, basic, sdk, note, link, source }
}

export const groups = [
  {
    label: 'Configuration',
    rows: [
      row('columns', 'Multiple columns',
        configure('Combine fields in a vector or SQL expression.'),
        included('Select the columns in Studio.'),
        'A combined vector can match words across fields. KizunaSearch also matches each typed word in any selected field of the same row, so one word can match the name and another the brand. You can also restrict a request to one field.',
        '/setup/schema'),
      row('index', 'Search indexes',
        configure('Write a GIN index for your search expression.'),
        configure('Review the index SQL that Studio or the CLI generates.'),
        'Native search can scan a column without an index. For larger tables, choose a matching index. KizunaSearch requires PGroonga and uses a B-tree for exact decimals. Both approaches use database space and add work to writes.',
        '/setup/pgroonga'),
      row('weights', 'Field weights',
        configure('Use setweight and ranking weights in SQL.'),
        configure('Set weights from 1 to 100 in Studio.'),
        'Select at least two search fields to see Field weights in Studio. Set title to 5 and description to 1 to favor a match in the title. Compare the order of results because the two scoring systems use different scales.',
        '/search/ranking'),
      row('agent', 'Setup with a coding agent',
        custom('Ask an agent to write and test the SQL.'),
        included('Generate a migration with the CLI or MCP tools.'),
        'Both offer MCP tools. The KizunaSearch skill guides an agent through choosing fields, generating SQL and checking access. You can authorize one reviewed change.',
        '/agents/mcp', 'https://supabase.com/docs/guides/ai-tools/mcp'),
    ],
  },
  {
    label: 'Matching',
    rows: [
      row('typos', 'Misspelled words',
        custom('Add a similarity rule, often with pg_trgm.'),
        included('PGroonga checks for close spellings.'),
        'By default, KizunaSearch allows one typo at four characters and two at eight. In Search settings, you can change both lengths, limit corrections by field and choose how many results are enough to skip corrections.',
        '/search/matching', trigrams),
      row('fragments', 'Missing letters',
        custom('Write a rule for shortened labels.'),
        configure('Enable partial words for short names.'),
        'Partial words can match “wire hdpones” against Wireless Headphones. This check skips labels with more than 32 parts in the first 256 characters. It can scan rows, so measure query time on your table. To handle a missing space, enable split_join in Search settings.',
        '/search/matching'),
      row('prefix', 'Search as you type',
        included('Use the :* prefix operator in a tsquery.'),
        included('Type the start of any word.'),
        'For a prefix such as headph, a raw PostgreSQL query can use headph:*. The websearch mode in our test treats headph as a word. KizunaSearch accepts the start of any typed word and ranks a whole earlier word above its start. A prefix option can require whole words. In Search settings, you can restrict prefixes to the last word.',
        '/search/matching'),
      row('proximity', 'Words near each other',
        included('Use phrase or exact-distance operators.'),
        configure('Choose a maximum gap for two words.'),
        'Postgres supports adjacency and exact positions in a tsquery. With proximity enabled, KizunaSearch accepts two ordered words and a gap from 0 to 32 intervening words in the same field.',
        '/search/proximity'),
      row('words', 'Word matching',
        included('Match terms with the selected language rules.'),
        included('Match terms and prefixes in text fields.'),
        'The engines split and normalize text differently. KizunaSearch matches srl to S.R.L. and other dotted abbreviations. Test punctuation, accents and real names in each language your users type. In Search settings, you can preserve accents and decide whether a dot separates words, disappears or stays in the text.',
        '/search/matching'),
      row('operators', 'Spaces, AND and OR',
        included('Use spaces for AND in web search or type OR.'),
        different('Separate words with spaces. OR is an ordinary word.'),
        'In the catalog test, Supabase matched one product for wireless headphones. KizunaSearch returned the same product first, followed by five products that match one of the two words. Both returned the same 12 products for headphones OR speaker, but KizunaSearch read OR as a word. Do not assume the two query languages are interchangeable.',
        '/search/matching'),
      row('language', 'Stemming and stop words',
        included('Choose dictionaries such as English.'),
        different('PGroonga uses its own tokenization rules.'),
        'The English configuration can reduce related forms to the same stem and ignore common words. KizunaSearch does not expose a PostgreSQL text search dictionary selector.',
        '/search/matching', controls),
      row('syntax', 'Quotes and exclusions',
        included('Web search accepts quotes and a minus sign.'),
        different('Enable phrase and exclusion operators in Search settings.'),
        'The default search ignores the minus sign in wireless -headphones and ranks Wireless Headphones first. Enable custom matching to exclude that product or to require a quoted phrase.',
        '/search/matching', controls),
    ],
  },
  {
    label: 'Results',
    rows: [
      row('rank', 'Relevance order',
        configure('Sort by ts_rank or ts_rank_cd in SQL.'),
        included('Get ranked hits from the first request.'),
        'A basic textSearch filter selects rows. Add a ranking expression to order them by relevance. The basic KizunaSearch function ranks records by how many typed words they match and how closely, then by field weights and the PGroonga score, with the primary key breaking ties. In Search settings, choose ascending or descending key order for tied hits.',
        '/search/ranking'),
      row('highlight', 'Match highlights',
        configure('Use ts_headline for marked excerpts.'),
        included('Receive matching positions by field.'),
        'Postgres can return a marked snippet. KizunaSearch returns offsets and lengths in Unicode code points for supported visible fields. A fuzzy hit, or a word matched without its inner punctuation, can lack literal positions. Render the original text safely in both cases. Choose token highlights in Search settings to mark a word even when its spelling differs.',
        '/search/highlights', controls),
      row('facets', 'Facets and groups',
        custom('Aggregate the matching rows in SQL.'),
        included('Request facet counts and groups in the same call.'),
        'For a brand picker, request a facet on a visible field. Check the truncation flag before treating a list of facet values as complete.',
        '/search/pages'),
      row('pages', 'Pages and totals',
        included('Use a range and request a count.'),
        included('Call the page function for totals and a cursor.'),
        'The basic search function returns up to 20 hits. With the page function installed, keep the query and filters stable between cursor requests. A cursor does not freeze a changing table.',
        '/search/pages', dataApi),
      row('filter', 'Filters and ranges',
        included('Chain Supabase filters on your query.'),
        configure('Enable filters and choose the fields.'),
        'Direct filters work well for a price slider. KizunaSearch can apply configured filters before it computes ranked pages and facets. Use exact numeric fields for money.',
        '/search/filters', dataApi),
    ],
  },
  {
    label: 'Location and AI',
    rows: [
      row('geo', 'Distance and radius',
        custom('Combine PostGIS with the text query.'),
        configure('Select a location field and enable PostGIS.'),
        'With a PostGIS geography point on each row, pass a center and radius to the generated search function. You can sort the results by distance.',
        '/search/geo', spatial),
      row('hybrid', 'Hybrid search',
        custom('Combine keyword and vector ranks in SQL.'),
        configure('Choose a vector field and pass an embedding.'),
        'Both require pgvector and compatible embeddings. KizunaSearch generates the ranking function. You supply an embedding model and decide what data it can process.',
        '/search/hybrid', hybrid),
      row('refresh', 'Embedding updates',
        custom('Choose how to refresh embeddings when rows change.'),
        configure('Run the optional queue and refresh worker.'),
        'A text index follows row changes inside Postgres. A model must compute new embeddings separately. Review the provider, compute cost and retry policy before enabling the worker.',
        '/search/refresh', hybrid),
    ],
  },
  {
    label: 'Setup and access',
    rows: [
      row('first', 'First query',
        included('Call textSearch() on one text column.'),
        configure('Choose fields, review the SQL and apply it once.'),
        'A direct Supabase query takes less setup for a simple text box. KizunaSearch prepares an index and a search function for each table you configure.',
        '/guide', textSearch),
      row('client', 'Client integration',
        included('Use the Supabase client you already have.'),
        included('Use the SDK or call the generated RPC directly.'),
        'The SDK turns a table name into a call to your search function. Both paths use your current Supabase session. The matching rules live in Postgres.',
        '/clients/overview', textSearch),
      row('storage', 'Where rows live',
        included('Search the original Postgres table.'),
        included('Search the original Postgres table.'),
        'Both keep indexes in your project. You can edit a product and search the updated name without syncing a second catalog.',
        '/getting-started/how-it-works'),
      row('access', 'Row permissions',
        included('Table grants and row policies apply.'),
        included('The function runs with the caller’s rights.'),
        'The migration grants signed-in users permission to call the function by default. Table grants and RLS still decide which rows the caller may read. Keep privileged keys out of client code.',
        '/setup/permissions', access),
    ],
  },
]

export const features = groups.flatMap(group => group.rows)
export const overview = ['columns', 'index', 'weights', 'typos', 'highlight', 'rank', 'facets', 'first']
  .map(id => features.find(feature => feature.id === id))

const headphones = ['1', '2', '3', '8']
const wireless = ['1', '4', '7']
const wirelessHeadphones = ['1', '2', '3', '4', '7', '8']
const audio = ['1', '115', '116', '117', '118', '119', '2', '3', '4', '6', '8', '83']
const fuzzyOnly = {
  standard: headphones, standardMarks: [],
  without: 'PGroonga still finds all four names. The misspelled word has no literal highlight. Turn on partial words to see which letters matched.',
}
const fragmentsOnly = {
  standard: [], standardMarks: [],
  without: 'Neither search found a match. Turn on partial words to match shortened and split names.',
}

export const observations = [
  { q: 'headpones', basic: [], sdk: headphones, marks: [[9, 5], [15, 4]], ...fuzzyOnly,
    why: 'PGroonga finds all four products even without the second h. The optional pass adds the highlights.' },
  { q: 'headphones', basic: headphones, sdk: headphones, marks: [[9, 10]],
    why: 'Both calls match the complete word. The private prototype stays hidden.' },
  { q: 'headph', basic: [], sdk: headphones, marks: [[9, 6]],
    why: 'Web search looks for a whole word. A native tsquery with headph:* also finds all four.' },
  { q: 'wire hdpones', basic: [], sdk: wireless, marks: [[0, 4], [9, 1], [12, 2], [15, 4]],
    standard: wireless, standardMarks: [[0, 4]],
    without: 'Without partial words, wire matches the start of all three Wireless products, and each hit lists hdpones as missing.',
    why: 'The fragment pass recovers the missing letters, so Wireless Headphones matches both words and comes first. The other two Wireless products follow without hdpones.' },
  { q: 'wispeker', basic: [], sdk: ['4'], marks: [[0, 2], [9, 3], [13, 3]], ...fragmentsOnly,
    why: 'The fragment pass finds the typed letters across both words in Wireless Speaker.' },
  { q: 'wireless -headphones', basic: ['4', '7'], sdk: wirelessHeadphones, marks: [[0, 8], [9, 10]],
    why: 'Supabase web search understands the exclusion and returns Wireless Speaker and Wireless Earbuds. KizunaSearch reads the minus sign as part of the word, so Wireless Headphones comes first.' },
  { q: '"wireless headphones"', basic: ['1'], sdk: wirelessHeadphones, marks: [[0, 8], [9, 10]],
    why: 'Supabase web search treats the quoted words as a phrase. KizunaSearch reads the quotes as part of the words and returns the same list as without quotes.' },
  { q: 'wireless headphones', basic: ['1'], sdk: wirelessHeadphones, marks: [[0, 8], [9, 10]],
    why: 'Both calls find Wireless Headphones. KizunaSearch then lists the products that match one of the two words, and each hit names the other word as missing.' },
  { q: 'headphones OR speaker', basic: audio, sdk: audio, marks: [[9, 10]],
    why: 'Both calls return the same 12 products. Supabase reads uppercase OR as an operator, while KizunaSearch reads it as a word, so each product matches one of the three words.' },
  { q: 'headphone', basic: headphones, sdk: headphones, marks: [[9, 9]],
    why: 'The English search dictionary handles the plural. KizunaSearch also accepts the singular as a prefix.' },
  { q: 'head phones', basic: [], sdk: headphones, marks: [[9, 4], [13, 6]],
    standard: headphones, standardMarks: [[9, 4], [13, 6]],
    without: 'Without partial words, head matches the start of Headphones, and each hit lists phones as missing. The highlights still mark both pieces.',
    why: 'The fragment pass joins two pieces of the same word, so no word is missing.' },
  { q: 'headpphones', basic: [], sdk: headphones, marks: [[9, 10]], ...fuzzyOnly,
    why: 'The extra p is a typo. All ten letters of Headphones match in order.' },
  { q: 'heapones', basic: [], sdk: headphones, marks: [[9, 3], [13, 1], [15, 4]], ...fuzzyOnly,
    why: 'Two letters are missing. PGroonga still finds the products and the fragment pass marks the rest.' },
  { q: 'hdpones', basic: [], sdk: headphones, marks: [[9, 1], [12, 2], [15, 4]], ...fragmentsOnly,
    why: 'Three missing letters put this query beyond the default typo tolerance in our test.' },
  { q: 'wir less', basic: [], sdk: wireless, marks: [[0, 3], [4, 4]],
    standard: wireless, standardMarks: [[0, 3], [4, 4]],
    without: 'Without partial words, wir matches the start of Wireless, and each hit lists less as missing. The highlight still marks less inside Wireless.',
    why: 'Only the letters in wir and less light up. The missing e stays unmarked.' },
  { q: 'wir phones', basic: [], sdk: wireless, marks: [[0, 3], [13, 6]],
    standard: wireless, standardMarks: [[0, 3], [13, 6]],
    without: 'Without partial words, wir matches the start of all three Wireless products, and each hit lists phones as missing. The highlight still marks phones inside Headphones.',
    why: 'The start of Wireless and the end of Headphones identify Wireless Headphones, which comes first. The other two Wireless products follow without phones.' },
  { q: 'wireless', basic: ['1', '4', '7'], sdk: ['1', '4', '7'], marks: [[0, 8]],
    why: 'Both calls match the whole word Wireless on the three published products. Partial words do not change the list.' },
  { q: 'speaker', basic: ['115', '116', '117', '118', '119', '4', '6', '83'], sdk: ['115', '116', '117', '118', '119', '4', '6', '83'], marks: [[10, 7]],
    why: 'Both calls match Speaker on eight products, including Bluetooth Speaker. Partial words do not change the list.' },
  { q: 'wireless speaker', lead: '4', basic: ['4'], sdk: ['1', '115', '116', '117', '118', '119', '4', '6', '7', '83'], marks: [[0, 8], [9, 7]],
    why: 'Supabase returns Wireless Speaker. KizunaSearch ranks it first and adds nine products that match just one word.' },
  { q: 'wireless earbuds', lead: '7', basic: ['7'], sdk: ['1', '4', '7'], marks: [[0, 8], [9, 7]],
    why: 'Supabase web search requires both words and returns Wireless Earbuds. KizunaSearch keeps that product and the other two Wireless products, which leave earbuds unmatched.' },
  { q: 'wireless zzzzz', basic: [], sdk: ['1', '4', '7'], marks: [[0, 8]],
    why: 'Supabase web search requires both words, so zzzzz removes every row. KizunaSearch keeps the three Wireless products and leaves zzzzz unmatched.' },
  { q: 'wire headphones', basic: [], sdk: ['1', '2', '3', '4', '7', '8'], marks: [[0, 4], [9, 10]],
    why: 'Web search looks for the whole word wire and returns nothing. KizunaSearch matches wire at the start of Wireless and headphones as a whole word, then keeps products that match only one of those words.' },
  { q: 'wirelessheadphones', basic: [], sdk: ['1'], marks: [[0, 8], [9, 10]],
    standard: [], standardMarks: [],
    without: 'Neither search found a match. Turn on partial words to split the joined name.',
    why: 'The fragment pass splits wirelessheadphones into the two words of Wireless Headphones.' },
  { q: '"headphones"', basic: ['1', '2', '3', '8'], sdk: ['1', '2', '3', '8'], marks: [[9, 10]],
    why: 'Supabase web search treats the quotes as a phrase and still matches Headphones. KizunaSearch reads the quotes as ordinary characters and returns the same four products.' },
].map(item => ({
  standard: item.sdk, standardMarks: item.marks, without: item.why, ...item,
}))

const tuningPair = (label, q, why, before, after) => ({ label, q, why, before, after })

const speakers = ['4', '6', '83', '115', '116', '117', '118', '119']

export const tuningExamples = [
  tuningPair('Two typos', 'speekir',
    '“Speekir” differs from “speaker” in two places. Lowering the cutoff by one letter brings back all eight speakers.',
    { title: 'From eight letters', tuning: { min_len_2typo: 8 }, ids: [], marks: [] },
    { title: 'From seven letters', tuning: { min_len_2typo: 7 }, ids: speakers, marks: [[9, 7]] }),
  tuningPair('Earlier prefix', 'wire headphones',
    'Both words must match. When only the last word can be unfinished, “wire” is too short to match “Wireless”.',
    { title: 'Last word only', tuning: { prefix: 'last', matching: 'all', max_typos: 0, split_join: 'off' }, ids: [], marks: [] },
    { title: 'Any word', tuning: { prefix: true, matching: 'all', max_typos: 0, split_join: 'off' }, ids: ['1'], marks: [[0, 8], [9, 10]] }),
  tuningPair('Partial matches', 'wireless headphones',
    'One product matches both words. Filling the page adds five products that match just one.',
    { title: 'Fill the page', tuning: { matching: 'fill' }, ids: ['1', '2', '3', '4', '7', '8'], marks: [[0, 8], [9, 10]] },
    { title: 'Drop only after a miss', tuning: { matching: 'drop' }, ids: ['1'], marks: [[0, 8], [9, 10]] }),
  tuningPair('Unknown word', 'wireless zzzzz',
    'No product contains “zzzzz”. Dropping the last word after a miss recovers the three Wireless products.',
    { title: 'Keep every word', tuning: { drop_tokens_threshold: 0 }, ids: [], marks: [] },
    { title: 'Drop after a miss', tuning: { drop_tokens_threshold: 1 }, ids: ['1', '4', '7'], marks: [[0, 8]] }),
  tuningPair('Minus sign', 'wireless -headphones',
    'The minus sign removes Wireless Headphones and leaves Wireless Speaker and Wireless Earbuds.',
    { title: 'Ignore the sign', tuning: { operators: false }, ids: ['1'], marks: [[0, 8], [9, 10]] },
    { title: 'Exclude headphones', tuning: { operators: true }, ids: ['4', '7'], marks: [[0, 8]] }),
  tuningPair('Quotes', '"head"',
    'Quotes require the whole word “head”. Without that rule, the same letters match the beginning of “Headphones”.',
    { title: 'Require a whole word', tuning: { operators: true }, ids: [], marks: [] },
    { title: 'Ignore quotes', tuning: { operators: false }, ids: ['1', '2', '3', '8'], marks: [[9, 10]] }),
  tuningPair('Punctuation', 'w.i.r.e.l.e.s.s.',
    'The catalog spells “Wireless” without dots. Removing the dots before matching gives the same results as typing “wireless”.',
    { title: 'Keep the dots', tuning: { punctuation: 'keep' }, ids: [], marks: [] },
    { title: 'Remove the dots', tuning: { punctuation: 'join' }, ids: ['1', '4', '7'], marks: [[0, 8]] }),
  tuningPair('Accents', 'spéaker',
    'With typo correction off, “é” matches “e” only when the search ignores accents.',
    { title: 'Keep accents', tuning: { accents: 'preserve', max_typos: 0 }, ids: [], marks: [] },
    { title: 'Ignore accents', tuning: { accents: 'fold', max_typos: 0 }, ids: speakers, marks: [[9, 7]] }),
  tuningPair('Joined word', 'wirelessheadphones',
    'The shopper left out a space. Joining adjacent words in the name recovers Wireless Headphones.',
    { title: 'Keep words separate', tuning: { split_join: 'off', max_typos: 0 }, ids: [], marks: [] },
    { title: 'Try joining words', tuning: { split_join: 'fallback', max_typos: 0 }, ids: ['1'], marks: [[0, 19]] }),
  tuningPair('One typo', 'headpones',
    'The missing “h” rules out all four headphone products until the search allows one edit.',
    { title: 'Exact spelling', tuning: { max_typos: 0 }, ids: [], marks: [] },
    { title: 'Allow one typo', tuning: { max_typos: 1 }, ids: ['1', '2', '3', '8'], marks: [[9, 10]] }),
  tuningPair('Corrected word', 'headpones',
    'The same four products match both times. Only the second setting marks “Headphones” when the shopper types “headpones”.',
    { title: 'Highlight typed text', tuning: { highlights: 'literal' }, ids: ['1', '2', '3', '8'], marks: [] },
    { title: 'Highlight matched word', tuning: { highlights: 'token' }, ids: ['1', '2', '3', '8'], marks: [[9, 10]] }),
  tuningPair('Equal scores', 'wireless',
    'The three products tie on relevance. Reversing the order of their IDs puts Wireless Earbuds first.',
    { title: 'Lowest ID first', tuning: { tie_break: 'asc' }, ids: ['1', '4', '7'], marks: [[0, 8]] },
    { title: 'Highest ID first', tuning: { tie_break: 'desc' }, ids: ['7', '4', '1'], marks: [[0, 8]] }),
]

export function comparisonMarkdown(short = false) {
  const selected = short ? [{ label: 'Key differences', rows: overview }] : groups
  const lines = [
    'These recorded calls searched the name field of the same 128 public products without custom matching. Supabase used English web search. The same KizunaSearch request was run with partial words off and on. KizunaSearch counts include products that matched only some of the words.',
    '', '| Query | Supabase web search | KizunaSearch | KizunaSearch with partial words |', '| --- | ---: | ---: | ---: |',
    ...observations.map(item => '| `' + item.q + '` | ' + item.basic.length + ' | ' + item.standard.length + ' | ' + item.sdk.length + ' |'),
    '', 'A native tsquery using `headph:*` also returned four rows. For `headpones`, PGroonga matched four rows even with partial words off. The optional pass adds the highlight ranges.',
    '', '**How settings change the results**',
    '', 'For these pairs, we installed custom matching with its defaults on the same 128 products. Each search overrides only the settings shown. See [Customize a table](/search/matching#customize-a-table).',
    '',
  ]
  for (const example of tuningExamples) {
    lines.push('**' + example.label + '** (' + '`' + example.q + '`)', '', example.why, '')
    for (const side of [example.before, example.after]) {
      const count = side.ids.length
      const lead = '- ' + side.title + ' (`' + JSON.stringify(side.tuning) + '`) returned ' + count + (count === 1 ? ' match' : ' matches')
      lines.push(count ? lead + ', starting at id ' + side.ids[0] + ' with ranges ' + JSON.stringify(side.marks) + '.' : lead + '.')
    }
    lines.push('')
  }
  for (const group of selected) {
    lines.push('', '**' + group.label + '**', '', '| Feature | Basic Supabase search | KizunaSearch SDK |', '| --- | --- | --- |')
    for (const item of group.rows) {
      lines.push('| [' + item.name + '](' + item.link + ') | ' + item.basic.text + ' | ' + item.sdk.text + ' |')
    }
    for (const item of group.rows) lines.push('', '- [' + item.name + '](' + item.source + ') — ' + item.note)
  }
  return lines.join('\n')
}
