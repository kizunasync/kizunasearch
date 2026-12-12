package com.kizunasync.search

import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.postgrest.postgrest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

suspend inline fun <reified T : Any> SupabaseClient.searchRows(
    table: String,
    query: String,
    field: String? = null,
    comparison: String? = null,
    options: JsonObject? = null,
): List<T> {
    val name = searchFunction(table, query)
    val params = searchParameters(query, field, comparison, options)
    return postgrest.rpc(name, params).decodeList<T>()
}

suspend inline fun <reified T : Any> SupabaseClient.searchPage(
    table: String,
    query: String,
    field: String? = null,
    comparison: String? = null,
    options: JsonObject? = null,
    page: JsonObject = JsonObject(emptyMap()),
): T {
    val name = searchFunction(table, query)
    val params = searchParameters(query, field, comparison, options, page)
    return postgrest.rpc("${name}_page", params).decodeAs<T>()
}

@PublishedApi
internal fun searchParameters(
    query: String,
    field: String?,
    comparison: String?,
    options: JsonObject?,
    page: JsonObject? = null,
): JsonObject = buildJsonObject {
    put("q", query)
    field?.let { put("search_field", it) }
    comparison?.let { put("comparison", it) }
    options?.let { put("options", it) }
    page?.let { put("page", it) }
}
