import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.postgrest.postgrest
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

@Serializable
private data class Fields(val name: String? = null)

@Serializable
private data class ResultRow(val id: String, val fields: Fields)

@Composable
fun Products(supabase: SupabaseClient) {
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("headphones") }
    var hits by remember { mutableStateOf<List<ResultRow>?>(null) }
    var loading by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }

    fun search() {
        val term = query.trim()
        if (loading || term.isEmpty()) return
        loading = true
        failed = false
        hits = null

        scope.launch {
            try {
                val params = buildJsonObject { put("q", term) }
                hits = supabase.postgrest
                    .rpc("kizunasearch_products", params)
                    .decodeList<ResultRow>()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                failed = true
            } finally {
                loading = false
            }
        }
    }

    Column {
        OutlinedTextField(
            value = query,
            onValueChange = { if (it.codePointCount(0, it.length) <= 80) query = it },
            enabled = !loading,
            label = { Text("Product") },
        )
        Button(
            enabled = query.isNotBlank() && !loading,
            onClick = { search() },
        ) {
            Text(if (loading) "Searching…" else "Search")
        }

        when {
            failed -> Text("Search failed. Try again.")
            hits?.isEmpty() == true -> Text("Try a different product name.")
        }

        LazyColumn {
            items(hits.orEmpty(), key = { it.id }) { hit ->
                Text(hit.fields.name ?: hit.id)
            }
        }
    }
}
