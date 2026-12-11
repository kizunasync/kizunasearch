import com.kizunasync.search.searchPage
import com.kizunasync.search.searchRows
import java.io.File
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.*

fun main() = runBlocking {
    val client = makeClient(System.getenv("KS_URL"), System.getenv("KS_KEY"))
    val input = Json.parseToJsonElement(File(System.getenv("KS_CASES")).readText()).jsonArray
    try {
        val results = input.map { element ->
            val item = element.jsonObject
            val table = item.getValue("table").jsonPrimitive.content
            val query = item.getValue("q").jsonPrimitive.content
            val field = item["field"]?.jsonPrimitive?.content
            val comparison = item["comparison"]?.jsonPrimitive?.content
            val options = item["options"]?.jsonObject
            val page = item["page"]?.jsonObject
            try {
                if (page == null) {
                    JsonArray(client.searchRows<JsonObject>(table, query, field, comparison, options))
                } else {
                    client.searchPage<JsonObject>(table, query, field, comparison, options, page)
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                buildJsonObject {
                    put("rejected", true)
                    put("reason", error.javaClass.simpleName)
                }
            }
        }
        val exampleRows = findProducts(client, "headpones")
        val examplePage = productPage(client, "headphones")
        val ids = listOf("1", "2", "3", "8")
        check(exampleRows.map { it.getValue("id").jsonPrimitive.content }.sorted() == ids)
        check(examplePage.getValue("hits").jsonArray.map {
            it.jsonObject.getValue("id").jsonPrimitive.content
        }.sorted() == ids)
        File(System.getenv("KS_RESULTS")).writeText(JsonArray(results).toString())
    } finally {
        client.close()
    }
}
