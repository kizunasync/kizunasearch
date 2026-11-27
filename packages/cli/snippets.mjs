import { clientSetup } from './client-setup.mjs'

export const platforms = [
  ['react', 'React', 'jsx', 'Products.jsx'],
  ['vue', 'Vue', 'vue', 'Products.vue'],
  ['vanilla', 'Vanilla JS', 'js', 'products.js'],
  ['typescript', 'TypeScript', 'ts', 'products.ts'],
  ['svelte', 'Svelte', 'svelte', 'Products.svelte'],
  ['expo', 'Expo', 'jsx', 'ProductsExpo.jsx'],
  ['swift', 'Swift', 'swift', 'Products.swift'],
  ['kotlin', 'Kotlin', 'kotlin', 'Products.kt'],
  ['dart', 'Flutter', 'dart', 'products.dart'],
  ['python', 'Python', 'python', 'products.py'],
  ['csharp', 'C#', 'csharp', 'Products.cs'],
].map(([id, label, lang, file]) => ({ id, label, lang, file }))

const indent = (s, n) => s.replace(/^(?=.)/gm, ' '.repeat(n))

export function literal(value, lang) {
  return (
    '"' +
    Array.from(value, (char) => {
      if (char === '$' && (lang === 'dart' || lang === 'kotlin')) return '\\$'
      const code = char.codePointAt(0)
      if (
        (code < 32 && !['\t', '\n', '\r'].includes(char)) ||
        [0x85, 0x2028, 0x2029].includes(code)
      ) {
        return lang === 'swift'
          ? '\\u{' + code.toString(16) + '}'
          : '\\u' + code.toString(16).padStart(4, '0')
      }
      return JSON.stringify(char).slice(1, -1)
    }).join('') +
    '"'
  )
}

function webExamples({ name, table, query, field }, sdk) {
  const quote = (s) =>
    "'" +
    literal(s, 'js').slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'") +
    "'"
  const imports = sdk ? "import { withSearch } from 'kizunasearch'\n" : ''
  const select = field ? `, { field: ${quote(field)} }` : ''
  const args = field ? `\n  search_field: ${quote(field)},` : ''
  const request = sdk
    ? `const hits = await withSearch(supabase)
  .from(${quote(table)})
  .search(${quote(query)}${select})`
    : `const { data: hits, error } = await supabase.rpc(${quote(name)}, {
  q: ${quote(query)},${args}
})

if (error) throw error`
  const hook = `import { useState } from 'react'
${imports}
export function useSearch(supabase) {
  const [results, setResults] = useState([])

  async function search() {
${indent(request, 4)}
    setResults(hits)
  }

  return { results, search }
}`
  const types = field ? 'Record<string, unknown>' : '{ name: string | null }'
  const typed = sdk ? request.replace('.from(', '.from<Fields>(') : request
  return {
    react: hook,
    expo: hook,
    vanilla: imports + (sdk ? '\n' : '') + request,
    typescript: `import type { SupabaseClient } from '@supabase/supabase-js'
${imports}
type Fields = ${types}
type Result = { id: string; fields: Fields }

export async function search(supabase: SupabaseClient): Promise<Result[]> {
${indent(typed, 2)}
  return hits
}`,
    vue: `import { ref } from 'vue'
${imports}
const results = ref([])

async function search() {
${indent(request, 2)}
  results.value = hits
}`,
    svelte: `${imports}${sdk ? '\n' : ''}let results = $state([])

async function search() {
${indent(request, 2)}
  results = hits
}`,
  }
}

function deviceExamples(input) {
  const { name, table, query, field } = input
  const filename = JSON.stringify(name)
  const q = literal(query)
  const column = JSON.stringify(field)
  const params = Object.entries({ q, ...(field && { search_field: column }) })
  const args = params.map(([key, value]) => `"${key}": ${value}`).join(', ')
  const option = field ? `\n    field: ${column},` : ''
  const swiftType = field ? '[String: AnyJSON]' : 'Fields'
  const swiftModel = field
    ? ''
    : 'struct Fields: Decodable {\n    let name: String?\n}\n\n'
  const dartArgs = params
    .map(
      ([key]) => "'" + key + "': " + literal(key === 'q' ? query : field, 'dart'),
    )
    .join(', ')
  const swiftArgs = params
    .map(
      ([key]) => '"' + key + '": ' + literal(key === 'q' ? query : field, 'swift'),
    )
    .join(', ')
  return {
    swift: [
      `import KizunaSearch
import Supabase

${swiftModel}let hits = try await supabase.searchRows(
    in: "${table}",
    query: ${literal(query, 'swift')},${option}
    as: ${swiftType}.self
)`,
      `import Supabase

${swiftModel}struct ResultRow: Decodable {
    let id: String
    let fields: ${swiftType}
}

let hits: [ResultRow] = try await supabase
    .rpc(${filename}, params: [${swiftArgs}])
    .execute()
    .value`,
    ],
    kotlin: [
      `import com.kizunasync.search.searchRows
import kotlinx.serialization.json.JsonObject

val hits = supabase.searchRows<JsonObject>(
    table = "${table}",
    query = ${literal(query, 'kotlin')},${field ? '\n    field = ' + column + ',' : ''}
)`,
      `import io.github.jan.supabase.postgrest.postgrest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

val params = buildJsonObject {
${params.map(([key]) => `    put("${key}", ${literal(key === 'q' ? query : field, 'kotlin')})`).join('\n')}
}
val hits = supabase.postgrest
    .rpc(${filename}, params)
    .decodeList<JsonObject>()`,
    ],
    dart: [
      `import 'package:kizunasearch/kizunasearch.dart';

final hits = await supabase.searchRows(
  '${table}',
  ${literal(query, 'dart')},${field ? "\n  field: '" + field + "'," : ''}
);`,
      `final hits = await supabase.rpc(
  '${name}',
  params: {${dartArgs}},
);`,
    ],
    python: [
      `from kizunasearch import search

hits = search(supabase, "${table}", ${q}${field ? ', field=' + column : ''})`,
      `response = supabase.rpc(
    ${filename},
    {${args}},
).execute()
hits = response.data`,
    ],
    csharp: [
      `using KizunaSync.Search;
using System.Text.Json;

var hits = await supabase.SearchRowsAsync<JsonElement>(
    "${table}",
    ${q}${field ? ',\n    field: ' + column : ''});`,
      `using System.Collections.Generic;
using System.Text.Json;

var parameters = new Dictionary<string, object>
{
${params.map(([key, value]) => `    ["${key}"] = ${value},`).join('\n')}
};

var response = await supabase.Rpc(${filename}, parameters);
var hits = JsonSerializer.Deserialize<List<JsonElement>>(
    response.Content ?? throw new JsonException("Missing response."))
    ?? throw new JsonException("Expected an array.");`,
    ],
  }
}

export function snippets(name, query, field) {
  const input = { name, table: name.replace(/^kizunasearch_/, ''), query, field }
  const sdk = webExamples(input, true)
  const native = webExamples(input, false)
  const devices = deviceExamples(input)
  return platforms.map((item) => {
    const [code, rpc] = devices[item.id] ?? [sdk[item.id], native[item.id]]
    const lang = ['svelte', 'vue'].includes(item.id) ? 'js' : item.lang
    return { ...item, lang, code, native: rpc, setup: clientSetup(item.id) }
  })
}
