<script setup>
import { ref } from 'vue'
import { withSearch } from 'kizunasearch'

const props = defineProps({ supabase: { type: Object, required: true } })
const query = ref('headphones')
const hits = ref(null)
const loading = ref(false)
const failed = ref(false)

async function search() {
  if (loading.value || !query.value.trim()) return

  loading.value = true
  failed.value = false
  hits.value = null

  try {
    const data = await withSearch(props.supabase)
      .from('products')
      .search(query.value.trim())
    hits.value = data
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form @submit.prevent="search">
    <label
      >Product <input v-model="query" maxlength="80" :disabled="loading"
    /></label>
    <button :disabled="loading || !query.trim()">
      {{ loading ? 'Searching…' : 'Search' }}
    </button>
    <p v-if="failed" role="alert">Search failed. Try again.</p>
    <p v-else-if="!loading && hits?.length === 0" role="status">
      Try a different product name.
    </p>
    <ul>
      <li v-for="hit in hits" :key="hit.id">{{ hit.fields.name ?? hit.id }}</li>
    </ul>
  </form>
</template>
