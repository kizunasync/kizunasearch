<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { Search, X, Shuffle, ArrowUpRight, ArrowRight, ChevronDown, RotateCcw, SlidersHorizontal } from '@lucide/vue'
import ProductArt from './ProductArt.vue'
import { search, suggestions } from '../../shared/search.mjs'

const query = ref('headpones')
const brand = ref('')
const fuzzy = ref(true)
const data = ref(search(query.value))
const input = ref(null)
const offline = ref(false)
const loading = ref(false)
const elapsed = ref(null)
const selected = ref(null)
const dialog = ref(null)
const results = ref(null)
const suggestionsRow = ref(null)
const nextExample = ref(0)
const visibleExamples = ref(4)
const terms = suggestions.flat()
const alternatives = computed(() => terms.filter(term => term.toLowerCase() !== query.value.trim().toLowerCase()))
const examples = computed(() => Array.from({ length: visibleExamples.value }, (_, i) =>
  alternatives.value[(nextExample.value + i) % alternatives.value.length],
))

function shuffle() {
  nextExample.value = (nextExample.value + visibleExamples.value) % alternatives.value.length
}

let resize
let timer
let request
let revision = 0

function focus() {
  input.value?.focus()
  input.value?.select()
}
defineExpose({ focus })

function choose(value) {
  brand.value = ''
  fuzzy.value = true
  query.value = value
  focus()
}
function inspect(hit) {
  selected.value = hit
  dialog.value?.showModal()
}

function parts(hit) {
  const chars = Array.from(hit.name)
  const spans = []
  let cursor = 0
  for (const [start, end] of hit.name_ranges) {
    spans.push({ text: chars.slice(cursor, start).join('') })
    spans.push({ text: chars.slice(start, end).join(''), matched: true })
    cursor = end
  }
  spans.push({ text: chars.slice(cursor).join('') })
  return spans
}

async function update() {
  const seq = ++revision
  clearTimeout(timer)
  request?.abort()
  loading.value = true
  const body = { q: query.value, brand: brand.value, fuzzy: fuzzy.value }
  timer = setTimeout(async () => {
    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => controller.abort(), 4500)
    const start = performance.now()
    try {
      const response = await fetch('/api/search', {
        method: 'POST', body: JSON.stringify(body), signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }
      })
      if (!response.ok) throw Error()
      const next = await response.json()
      if (revision === seq) {
        data.value = next
        elapsed.value = Math.max(1, Math.round(performance.now() - start))
        offline.value = false
      }
    } catch {
      if (revision === seq) {
        data.value = search(body.q, body.brand, body.fuzzy)
        elapsed.value = null
        offline.value = true
      }
    } finally {
      clearTimeout(timeout)
      if (revision === seq) loading.value = false
    }
  }, 115)
}

function shortcut(event) {
  if (event.altKey && event.code === 'KeyK' && !document.querySelector('[role="dialog"] [type="search"]') && !dialog.value?.open) {
    event.preventDefault()
    focus()
  }
}
watch([query, brand, fuzzy], update)
watch(data, () => results.value?.scrollTo(0, 0), { flush: 'post' })
onMounted(() => {
  if ('ResizeObserver' in window) {
    resize = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      visibleExamples.value = width >= 426 ? 4 : width >= 337 ? 3 : 2
    })
    resize.observe(suggestionsRow.value)
  }
  window.addEventListener('keydown', shortcut)
  update()
})
onUnmounted(() => {
  revision++
  clearTimeout(timer)
  request?.abort()
  resize?.disconnect()
  window.removeEventListener('keydown', shortcut)
})
</script>
<template>
  <section class="panel" aria-label="Audio catalog playground">
    <div class="searchbox">
      <Search :size="22" :stroke-width="2.2"/>
      <input ref="input" v-model="query" maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false"
        aria-label="Search the audio catalog" placeholder="Search products…" @keydown.esc="choose('')">
      <button v-if="query" class="clear" aria-label="Clear search" @click="choose('')"><X :size="17"/></button>
      <kbd title="Focus product search (Alt+K)">⌥ K</kbd>
    </div>
    <div class="filters">
      <label class="select"><SlidersHorizontal :size="15"/>
        <select v-model="brand" aria-label="Filter by brand">
          <option value="">All brands</option>
          <option v-for="item in data.brands" :key="item" :value="item">{{ item }}</option>
        </select><ChevronDown :size="14"/>
      </label>
      <button role="switch" :aria-checked="fuzzy" @click="fuzzy = !fuzzy">
        Typo tolerance <span class="switch" :class="{ on:fuzzy }"><span/></span>
      </button>
    </div>
    <div ref="results" class="results" :aria-busy="loading">
      <button class="hit" v-for="hit in data.hits" :key="hit.id" @click="inspect(hit)" aria-haspopup="dialog">
        <ProductArt :product="hit"/>
        <span class="hit-desc">
          <strong><template v-for="(s,i) in parts(hit)" :key="i"><mark v-if="s.matched">{{ s.text }}</mark><template v-else>{{ s.text }}</template></template></strong>
          <span>{{ hit.brand }}</span>
        </span>
        <ArrowUpRight :size="18"/>
      </button>
      <div class="empty" v-if="!data.total">
        <template v-if="brand && data.unfiltered">
          <strong>No matches for {{ brand }}</strong>
          <button @click="brand = ''">Search all brands ({{ data.unfiltered }})</button>
        </template>
        <strong v-else>No matching products</strong>
        <button v-if="!fuzzy" @click="fuzzy=true">Turn on typo tolerance</button>
        <button v-if="!brand || !data.unfiltered" @click="choose('')"><RotateCcw :size="15"/> Show all products</button>
      </div>
    </div>
    <div class="meta"><span role="status" aria-live="polite">{{ data.total }} {{ data.total === 1 ? 'result' : 'results' }}<span v-if="!loading && elapsed !== null" aria-hidden="true"> · {{ elapsed }} ms</span></span>
      <span v-if="offline">Offline sample</span><span v-else>128 products</span>
    </div>
    <div ref="suggestionsRow" class="suggestions">
      <span>Try</span>
      <button v-for="s in examples" :key="s" @click="choose(s)">{{ s }}</button>
      <button class="more" title="More suggestions" aria-label="More suggestions" @click="shuffle"><Shuffle :size="15"/></button>
      <span class="suggestion-status" role="status">{{ examples.join(', ') }}</span>
    </div>
    <dialog ref="dialog" aria-labelledby="product-title" @click.self="dialog.close()">
      <div v-if="selected" class="product">
        <button class="close" @click="dialog.close()" aria-label="Close details"><X :size="20"/></button>
        <ProductArt :product="selected"/>
        <h2 id="product-title">{{ selected.name }}</h2>
        <p>{{ selected.brand }} · Sample product {{ selected.id }}</p>
        <h3>Highlighted text</h3>
        <p class="offsets" v-if="selected.name_ranges.length">
          <span v-for="[start,end] in selected.name_ranges" :key="start">{{ Array.from(selected.name).slice(start,end).join('') }} <code>[{{ start }}, {{ end }})</code></span>
        </p>
        <p v-else>Type a word to see its position in the name.</p>
        <a href="/search/highlights" class="inline">How highlights work <ArrowRight :size="16"/></a>
      </div>
    </dialog>
  </section>
</template>
