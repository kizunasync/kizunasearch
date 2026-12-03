<script setup>
import { computed, ref } from 'vue'
import { ArrowUpRight, Search } from '@lucide/vue'
import products from '../../generated/products.mjs'

const term = ref('')
const visible = computed(() => {
  const keyword = term.value.trim().toLowerCase()
  return products.filter(item => (item.name + ' ' + item.brand).toLowerCase().includes(keyword))
})
</script>

<template>
  <div class="catalog-list">
    <label>
      <Search :size="16" />
      <input v-model="term" type="search" placeholder="Filter by product or brand" aria-label="Filter demo products" />
      <span role="status">{{ visible.length }} of {{ products.length }}</span>
    </label>
    <ul v-if="visible.length" tabindex="0" aria-label="Public demo products">
      <li v-for="row in visible" :key="row.id">
        <a :href="'/demos/cmdk?q=' + encodeURIComponent(row.name)" target="_blank" rel="noopener">
          <span>{{ row.name }}</span><small>{{ row.brand }}</small><ArrowUpRight :size="15" />
        </a>
      </li>
    </ul>
    <p v-else>No products match this filter. <button @click="term = ''">Show all products</button></p>
  </div>
</template>

<style scoped>
.catalog-list { border: 1px solid var(--ks-border); background: var(--ks-panel); border-radius: 12px; overflow: hidden; }
label, a { display: flex; align-items: center; padding: 11px 16px; gap: 10px; font-size: 14px; }
label { background: var(--ks-soft); color: var(--ks-muted); }
label span, small { font-size: 12px; color: var(--ks-muted); white-space: nowrap; margin-left: auto; }
input { min-width: 0; flex: 1; color: var(--ks-text); }
input::placeholder { color: var(--ks-muted); }
.catalog-list ul { max-height: 340px; margin: 0; padding: 0; overflow-y: auto; list-style: none; overscroll-behavior: contain; }
.catalog-list li { margin: 0; border-top: 1px solid var(--ks-border); }
.catalog-list a { font-weight: 640; color: var(--ks-text); text-decoration: none; }
a:hover, a:focus-visible { background: var(--ks-tint-soft); }
a:focus-visible, ul:focus-visible, label:focus-within { outline: 2px solid var(--ks-focus); outline-offset: -2px; }
button, svg { color: var(--ks-link); }
p { padding-inline: 16px; }
</style>
