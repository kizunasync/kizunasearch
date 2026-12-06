export function readSchema(text, fromCatalog) {
  const raw = text.trim()
  const problem = error => ({ tables: [], error })
  if (!raw) return problem('')
  if (/^(?:(?:select|with|create|alter)\b|--)/i.test(raw)) {
    return problem('This looks like SQL. Run it in Supabase, then copy the tables cell from Results.')
  }
  if (/^(?:sb_|eyJ|postgres(?:ql)?:|https?:)/i.test(raw)) {
    return problem('Remove the key or URL. Paste only the tables JSON from Results.')
  }
  let value
  try {
    value = JSON.parse(raw)
    value = value?.[0]?.tables ?? value?.tables ?? value
    if (typeof value === 'string') value = JSON.parse(value)
  } catch {
    return problem('The JSON looks incomplete. Copy the whole tables cell, including the opening and closing brackets.')
  }
  if (Array.isArray(value) && !value.length) {
    return problem('This project has no public tables. Check the project and run the query again after creating a table.')
  }
  try {
    const tables = fromCatalog(value)
    const columns = tables.reduce((count, table) => count + table.columns.length, 0)
    return { tables, columns, error: '' }
  } catch {
    return problem('Studio couldn’t read the table names and column types. Run the schema query above and copy its tables cell.')
  }
}
