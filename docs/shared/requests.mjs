import { literal, platforms } from '../generated/snippets.mjs'
import { getExampleCode } from './product-page.mjs'
import { exampleQuery, placeOptions } from './places.mjs'

const cursor = Symbol('previous cursor')
const vector = Symbol('query vector')
const indent = (text, amount = 4) => text.replace(/^(?=.)/gm, ' '.repeat(amount))

function tree(value, lang) {
  if (value === cursor) {
    if (lang === 'swift') return '.string(nextCursor)'
    return lang === 'python' ? 'next_cursor' : 'nextCursor'
  }
  if (value === vector) {
    if (lang === 'python') return 'query_vector'
    if (lang === 'swift') return '.array(queryVector.map(AnyJSON.double))'
    if (lang === 'kotlin') return 'JsonArray(queryVector.map { JsonPrimitive(it) })'
    return 'queryVector'
  }
  if (typeof value === 'string') return literal(value, lang)
  if (typeof value === 'boolean' && lang === 'python')
    return value ? 'True' : 'False'
  if (typeof value !== 'object') return String(value)
  if (Array.isArray(value)) {
    const items = value.map((entry) => tree(entry, lang)).join(', ')
    if (lang === 'kotlin') return 'buildJsonArray { add(' + items + ') }'
    if (lang === 'csharp') return 'new[] { ' + items + ' }'
    return '[' + items + ']'
  }
  const entries = Object.entries(value)
  if (!entries.length) return lang === 'swift' ? '[:]' : '{}'
  const fields = entries.map(([name, child]) => {
    const source = tree(child, lang)
    if (lang === 'kotlin') return `put("${name}", ${source})`
    if (lang === 'csharp') return `${name} = ${source},`
    return `"${name}": ${source},`
  })
  const lines = indent(fields.join('\n'), lang === 'dart' ? 2 : 4)
  if (lang === 'kotlin') return `buildJsonObject {\n${lines}\n}`
  if (lang === 'swift') return `[\n${lines}\n]`
  if (lang === 'csharp') return `new\n{\n${lines}\n}`
  return `{\n${lines}\n}`
}

function webCall(page, input, direct, platform) {
  const call = page ? getExampleCode(input, direct) : exampleQuery(input, direct)
  if (platform === 'vanilla') return call
  const [imports, body] = direct
    ? ['', call]
    : [call.split('\n')[0] + '\n', call.slice(call.indexOf('\n') + 2)]
  const typed = platform === 'typescript'
  const params = [typed ? 'supabase: SupabaseClient' : 'supabase']
  if (page && input.page.cursor) {
    params.push(typed ? 'previousPage: { next_cursor: string }' : 'previousPage')
  }
  if (!page && input.mode !== 'lexical')
    params.push(typed ? 'queryVector: number[]' : 'queryVector')
  const head = typed
    ? "import type { SupabaseClient } from '@supabase/supabase-js'\n"
    : ''
  const declaration =
    typed && !direct && !page
      ? imports.replace('withSearch', 'withSearch, type SearchOptions')
      : imports
  const signature =
    params.length === 1 ? params[0] : '\n' + indent(params.join(',\n'), 2) + ',\n'
  const code =
    typed && !direct && !page
      ? body.replace('const options =', 'const options: SearchOptions =')
      : body
  const result = page ? 'results' : direct ? 'data' : 'hits'
  return `${head}${declaration}${head || declaration ? '\n' : ''}export async function ${page ? 'loadProducts' : 'findPlaces'}(${signature}) {
${indent(code, 2)}
  return ${result}
}`
}

function swift({ table, rpc, params, page }, direct) {
  if (direct) {
    return `import Supabase

let params: [String: AnyJSON] = ${tree(params, 'swift')}
let result: ${page ? '[String: AnyJSON]' : '[[String: AnyJSON]]'} = try await supabase
    .rpc("${rpc}", params: params)
    .execute()
    .value`
  }
  const args = Object.entries(params).map(
    ([name, value]) =>
      (name === 'q' ? 'query' : name === 'search_field' ? 'field' : name) +
      ': ' +
      tree(value, 'swift') +
      ',',
  )
  return `import KizunaSearch
import Supabase

struct Fields: Decodable {
    let ${page ? 'name' : 'title'}: String?
}

let result = try await supabase.${page ? 'searchPage' : 'searchRows'}(
    in: "${table}",
${indent(args.join('\n'))}
    as: Fields.self
)`
}

function kotlin({ table, rpc, params, page }, direct) {
  const method = page ? 'searchPage' : 'searchRows'
  const imports = [
    direct
      ? 'io.github.jan.supabase.postgrest.postgrest'
      : 'com.kizunasync.search.' + method,
    'kotlinx.serialization.json.JsonObject',
    'kotlinx.serialization.json.buildJsonObject',
    'kotlinx.serialization.json.put',
  ]
  if (page)
    imports.push(
      'kotlinx.serialization.json.add',
      'kotlinx.serialization.json.buildJsonArray',
    )
  if (params.options?.embedding)
    imports.push(
      'kotlinx.serialization.json.JsonArray',
      'kotlinx.serialization.json.JsonPrimitive',
    )
  const head =
    imports
      .sort()
      .map((name) => 'import ' + name)
      .join('\n') + '\n\n'
  if (direct) {
    return (
      head +
      `val params = ${tree(params, 'kotlin')}
val result = supabase.postgrest
    .rpc("${rpc}", params)
    .${page ? 'decodeAs' : 'decodeList'}<JsonObject>()`
    )
  }
  const args = Object.entries(params).map(
    ([name, value]) =>
      (name === 'q' ? 'query' : name === 'search_field' ? 'field' : name) +
      ' = ' +
      tree(value, 'kotlin') +
      ',',
  )
  return (
    head +
    `val result = supabase.${method}<JsonObject>(
    table = "${table}",
${indent(args.join('\n'))}
)`
  )
}

function python({ table, rpc, params, page }, direct) {
  if (direct) {
    return `params = ${tree(params, 'python')}
response = supabase.rpc("${rpc}", params).execute()
result = response.data`
  }
  const method = page ? 'search_page' : 'search'
  const { q, ...rest } = params
  const args = Object.entries(rest).map(
    ([name, value]) =>
      (name === 'search_field' ? 'field' : name) +
      '=' +
      tree(value, 'python') +
      ',',
  )
  return `from kizunasearch import ${method}

result = ${method}(
    supabase,
    "${table}",
    ${literal(q, 'python')},
${indent(args.join('\n'))}
)`
}

function dart({ table, rpc, params, page }, direct) {
  if (direct) {
    return `final result = await supabase.rpc(
  '${rpc}',
  params: ${indent(tree(params, 'dart'), 2).trimStart()},
);`
  }
  const { q, ...rest } = params
  const args = Object.entries(rest).map(
    ([name, value]) =>
      (name === 'search_field' ? 'field' : name) + ': ' + tree(value, 'dart') + ',',
  )
  return `import 'package:kizunasearch/kizunasearch.dart';

final result = await supabase.${page ? 'searchPage' : 'searchRows'}(
  '${table}',
  ${literal(q, 'dart')},
${indent(args.join('\n'), 2)}
);`
}

function csharp({ table, rpc, params, page }, direct) {
  if (direct) {
    return `using System.Collections.Generic;
using System.Text.Json;

var parameters = new Dictionary<string, object>
{
${indent(
  Object.entries(params)
    .map(([key, value]) => `["${key}"] = ${tree(value, 'csharp')},`)
    .join('\n'),
)}
};

var response = await supabase.Rpc("${rpc}", parameters);
var result = JsonSerializer.Deserialize<JsonElement>(
    response.Content ?? throw new JsonException("Missing response."));`
  }
  const { q, ...rest } = params
  const args = Object.entries(rest).map(
    ([name, value]) =>
      (name === 'search_field' ? 'field' : name) + ': ' + tree(value, 'csharp'),
  )
  return `using System.Text.Json;
using KizunaSync.Search;

var result = await supabase.${page ? 'SearchPageAsync' : 'SearchRowsAsync'}<JsonElement>(
    "${table}",
    ${literal(q, 'csharp')},
${indent(args.join(',\n'))});`
}

const mobileAndServer = { swift, kotlin, dart, python, csharp }

export function liveExamples(input) {
  const page = !!input.page
  const table = page ? 'products' : 'places'
  const rpc = 'kizunasearch_' + table + (page ? '_page' : '')
  const params = page
    ? { ...input, page: { ...input.page } }
    : { q: input.query, options: placeOptions(input) }
  if (page && !Object.keys(params.options).length) delete params.options
  if (page && params.page.cursor) params.page.cursor = cursor
  if (!page && input.mode !== 'lexical') params.options.embedding = vector
  return platforms.map((item) => {
    const render = mobileAndServer[item.id]
    const source = (direct) =>
      render
        ? render({ table, rpc, params, page }, direct)
        : webCall(page, input, direct, item.id)
    return { ...item, code: source(false), native: source(true) }
  })
}
