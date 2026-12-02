export function columnHelp(type) {
  const name = type.trim().toLowerCase().replace(/^extensions\./, '')
  if (name.endsWith('[]') || name.startsWith('_')) {
    return 'Search has no matching rule for this array type. For terms or labels, keep a text[] column with the values people should find. For an exact ID, use a separate uuid column.'
  }
  if (/^vector(?:\(|$)/.test(name)) {
    return 'For semantic search, choose this field under Embedding column. It needs a fixed size of 1 to 2,000 dimensions. For keywords, select the source text under Search.'
  }
  if (/^(?:halfvec|sparsevec)(?:\(|$)/.test(name)) {
    return 'The embedding search expects a vector column. For 1 to 2,000 dimensions, store the embeddings in a vector column of that size and choose it under Embedding column.'
  }
  if (/^geography(?:\(|$)/.test(name)) {
    return 'Use Location column under Partial words, location, vectors and filters to search by distance. It accepts a geography point in WGS 84. Use a separate text field for place names.'
  }
  if (/^(?:geometry|point)(?:\(|$)/.test(name)) {
    return 'Distance search expects a geography point in WGS 84. Convert the coordinates to that system in a separate geography column and choose it under Location column.'
  }
  if (name === 'json' || name === 'xml') {
    return 'Search needs an indexed value inside this document. Put the property people should find in a stored generated text column. For whole JSON documents, use jsonb if every value is safe to search.'
  }
  if (name === 'date') {
    return 'Date ranges need a timestamp. Add a stored timestamp column generated from this date at midnight, then select that column for Search.'
  }
  if (/^(?:interval|time|timetz)(?:\s|\(|$)/.test(name)) {
    return 'A time or duration has no built-in comparison here. Store the number of seconds in a separate numeric column for ranges, or use a text label for keyword search.'
  }
  if (name === 'bytea') {
    return 'Search cannot interpret binary data. Index a text column with the file name, caption or extracted text that users may read.'
  }
  if (name === 'money') {
    return 'Currency formatting depends on the database locale. Store the amount in a separate numeric column for exact comparisons and keep the currency code in its own field.'
  }
  if (/^(?:citext|bpchar|char|character)(?:\(|$)/.test(name)) {
    return 'This string type has no matching index here. Add a stored text column generated from the value cast to text, then select it under Search.'
  }
  return 'KizunaSearch has no matching rule for this type. Keep it in results or index a readable text label in a separate column. Use a stored generated column for an immutable expression. Otherwise, update the label when you save the row.'
}
