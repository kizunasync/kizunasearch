package com.kizunasync.search

private val tableName = Regex("[a-z][a-z0-9_]{0,37}")

@PublishedApi
internal fun searchFunction(table: String, query: String): String {
    require(table.matches(tableName)) { "Invalid table name." }
    require(query.codePointCount(0, query.length) <= 80) { "Use at most 80 characters." }
    return "kizunasearch_$table"
}

class KizunaSearch<T>(
    private val rpc: suspend (String, Map<String, Any>) -> List<T>
) {
    suspend fun search(
        table: String,
        query: String,
        field: String? = null,
        comparison: String? = null,
        options: Map<String, Any>? = null,
    ): List<T> {
        val name = searchFunction(table, query)
        val args = buildMap<String, Any> {
            put("q", query)
            field?.let { put("search_field", it) }
            comparison?.let { put("comparison", it) }
            options?.let { put("options", it) }
        }
        return rpc(name, args)
    }
}

fun matchedText(text: String, offset: Int, length: Int): String {
    require(offset >= 0 && length > 0)
    val start = text.offsetByCodePoints(0, offset)
    return text.substring(start, text.offsetByCodePoints(start, length))
}
