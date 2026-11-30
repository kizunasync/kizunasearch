<script>
  let { supabase } = $props()
  let query = $state('headphones')
  let hits = $state(null)
  let loading = $state(false)
  let failed = $state(false)

  async function search(event) {
    event.preventDefault()
    if (loading || !query.trim()) return

    loading = true
    failed = false
    hits = null

    try {
      const { data, error } = await supabase.rpc('kizunasearch_products', {
        q: query.trim(),
      })

      if (error) throw error

      hits = data
    } catch {
      failed = true
    } finally {
      loading = false
    }
  }
</script>

<form onsubmit={search}>
  <label>
    Product <input bind:value={query} maxlength="80" disabled={loading} />
  </label>
  <button disabled={loading || !query.trim()}>
    {loading ? 'Searching…' : 'Search'}
  </button>
  {#if failed}
    <p role="alert">Search failed. Try again.</p>
  {:else if !loading && hits?.length === 0}
    <p role="status">Try a different product name.</p>
  {/if}
  <ul>
    {#each hits ?? [] as hit (hit.id)}
      <li>{hit.fields.name ?? hit.id}</li>
    {/each}
  </ul>
</form>
