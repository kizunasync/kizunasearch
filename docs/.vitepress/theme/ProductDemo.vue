<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, Check, Link2, Search, X } from '@lucide/vue'
import { segments } from '../../generated/sdk.mjs'
import { productConfig, tunedProductConfig } from '../../shared/product-config.mjs'
import { brands, defaults, maxPrice, pageRequest, samplePage, validate } from '../../shared/product-page.mjs'
import { suggestions } from '../../shared/search.mjs'
import LiveQuery from './LiveQuery.vue'
import ProductArt from './ProductArt.vue'
import ToleranceSwitch from './ToleranceSwitch.vue'

const filters = ref({ ...defaults })
const submitted = ref({ ...defaults })
const cursor = ref(undefined)
const history = ref([])
const result = ref(samplePage(defaults))
const source = ref('sample')
const tuned = ref(true)
const duration = ref(null)
const error = ref('')
const busy = ref(false)
const link = ref('')
const group = ref(0)
let controller
let timeout
let timer
let reset
let revision = 0

const request = computed(() => pageRequest(submitted.value))
const terms = computed(() => suggestions[group.value])
const counts = computed(() => new Map(result.value.facets.brand.values.map(item => [item.value, item.count])))

function shareURL() {
  const url = new URL(window.location.href)
  for (const key of Object.keys(defaults)) {
    if (filters.value[key] === defaults[key]) url.searchParams.delete(key)
    else url.searchParams.set(key, String(filters.value[key]))
  }
  return url
}

async function share() {
  const url = shareURL()
  window.history.replaceState(window.history.state, '', url)
  try {
    await navigator.clipboard.writeText(url.href)
    link.value = 'Link copied'
  } catch {
    link.value = 'Copy the address bar'
  }
  clearTimeout(reset)
  reset = setTimeout(() => { link.value = '' }, 2200)
}

function refresh() {
  const id = ++revision
  clearTimeout(timer)
  clearTimeout(timeout)
  controller?.abort()
  busy.value = true
  error.value = ''
  const state = { ...filters.value, cursor: cursor.value }
  timer = setTimeout(async () => {
    controller = new AbortController()
    const abort = controller
    timeout = setTimeout(() => abort.abort(), 5000)
    const start = performance.now()
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abort.signal,
        body: JSON.stringify(state),
      })
      if (id !== revision) return
      if (response.status === 401 || response.status === 403) {
        error.value = 'Access to the sample database was denied.'
        return
      }
      if (response.status === 404 || response.status === 405) throw Error('Demo route unavailable')
      if (response.status >= 400 && response.status < 500) {
        error.value = 'The filters or page changed. Start again on the first page.'
        return
      }
      if (!response.ok) throw Error()
      const data = await response.json()
      if (id !== revision) return
      result.value = data.page
      source.value = data.source
      tuned.value = data.source !== 'postgres' || data.tuned
      duration.value = Math.round(performance.now() - start)
      submitted.value = state
    } catch {
      if (id !== revision) return
      if (state.cursor && !state.cursor.startsWith('sample:')) {
        error.value = 'The database went offline. Retry from the first page.'
        return
      }
      result.value = samplePage(state)
      source.value = 'offline'
      tuned.value = true
      duration.value = null
      submitted.value = state
    } finally {
      if (id === revision) {
        busy.value = false
        clearTimeout(timeout)
      }
    }
  }, 150)
}

function restart() {
  cursor.value = undefined
  history.value = []
  refresh()
}

function nextPage() {
  if (busy.value || !result.value.next_cursor) return
  history.value.push(cursor.value)
  cursor.value = result.value.next_cursor
  refresh()
}

function previousPage() {
  if (busy.value || !history.value.length) return
  cursor.value = history.value.pop()
  refresh()
}

watch(filters, restart, { deep: true })
onMounted(() => {
  const params = new URLSearchParams(location.search)
  const incoming = {
    q: params.get('q') ?? defaults.q,
    brand: params.get('brand') ?? defaults.brand,
    price: Number(params.get('price') ?? maxPrice),
    fuzzy: params.get('fuzzy') !== 'false',
    full: params.get('full') !== 'false',
    sort: params.get('sort') ?? defaults.sort,
  }
  if (validate(incoming)) filters.value = incoming
  else restart()
})
onUnmounted(() => {
  revision++
  clearTimeout(timer)
  clearTimeout(timeout)
  clearTimeout(reset)
  controller?.abort()
})
</script>

<template>
  <section class="catalog" id="catalog" aria-label="Interactive product catalog">
    <div class="row query">
      <Search :size="20" />
      <input v-model="filters.q" type="text" aria-label="Search products" placeholder="Browse all products"
        maxlength="80" autocomplete="off" spellcheck="false" @keydown.esc="filters.q = ''" />
      <button v-if="filters.q" aria-label="Clear search" @click="filters.q = ''"><X :size="16"/></button>
      <button class="share" @click="share" aria-live="polite">
        <Check v-if="link" :size="15" /><Link2 v-else :size="15" />{{ link || 'Share' }}
      </button>
    </div>
    <div class="row try">
      <span>Try</span>
      <button v-for="term in terms" :key="term" @click="filters.q = term">{{ term }}</button>
      <button class="more" @click="group = (group + 1) % suggestions.length">More <ArrowRight :size="13" /></button>
    </div>
    <div class="toolbar">
      <label>Brand
        <select v-model="filters.brand">
          <option value="">All brands</option>
          <option v-for="brand in brands" :key="brand" :value="brand">
            {{ brand }}{{ !filters.brand ? ' (' + (counts.get(brand) ?? 0) + ')' : '' }}
          </option>
        </select>
      </label>
      <label>Sort
        <select v-model="filters.sort">
          <option value="relevance">Relevance</option>
          <option value="asc">Price, low to high</option>
          <option value="desc">Price, high to low</option>
        </select>
      </label>
      <label>Up to <output>${{ filters.price }}</output>
        <input type="range" min="20" :max="maxPrice" step="5" v-model.number="filters.price" />
      </label>
      <div class="tolerances">
        <ToleranceSwitch v-model="filters.fuzzy">Typo tolerance</ToleranceSwitch>
        <ToleranceSwitch v-model="filters.full">Full tolerance</ToleranceSwitch>
      </div>
    </div>
    <div class="row stats" role="status">
      <span>{{ busy ? 'Searching…' : error ? 'Search failed' : result.total + (result.total === 1 ? ' result' : ' results') }}</span>
      <span v-if="!error">{{ source === 'postgres' ? 'Supabase Postgres' : source === 'sample' ? 'Sample API' : 'Offline sample' }}
        <template v-if="duration !== null"> · {{ duration }} ms</template>
      </span>
    </div>
    <div class="products" :aria-busy="busy">
      <div v-if="error" class="zero" role="alert">{{ error }} <button @click="restart">Retry</button></div>
      <div v-else-if="!result.total" class="zero">
        No products match those filters.
        <button v-if="!filters.fuzzy" @click="filters.fuzzy = true">Try typo tolerance</button>
        <button @click="filters = { ...filters, q: '', brand: '', price: maxPrice }">Show all products</button>
      </div>
      <div v-else v-for="hit in result.hits" :key="hit.id" class="row product">
        <ProductArt :product="{ id: hit.id, name: hit.fields.name }" />
        <div>
          <strong><template v-for="(span, i) in segments(hit.fields.name, hit.positions.name)" :key="i"><mark v-if="span.matched">{{ span.text }}</mark><template v-else>{{ span.text }}</template></template></strong>
          <small>{{ hit.fields.brand }}</small>
        </div>
        <span class="price">${{ hit.fields.price }}</span>
      </div>
    </div>
    <div class="row pager" v-if="!error && result.total">
      <button :disabled="!history.length || busy" @click="previousPage"><ArrowLeft :size="14" /> Previous</button>
      Page {{ history.length + 1 }}
      <button :disabled="!result.next_cursor || busy" @click="nextPage">Next <ArrowRight :size="14" /></button>
    </div>
  </section>
  <LiveQuery v-if="!error" :input="request"
    :response="result" :config="tuned ? tunedProductConfig : productConfig" />
</template>

<style scoped>
.catalog{container-type:inline-size;margin:24px 0 14px;border:1px solid var(--vp-c-divider);border-radius:15px;background:var(--vp-c-bg);font-size:14px;line-height:1.6;overflow:hidden;box-shadow:0 6px 24px #30112e08}
.row,button{display:flex;align-items:center;gap:9px}
button{color:var(--vp-c-brand-1);cursor:pointer;font-size:13px;font-weight:650}
.catalog :focus-visible{outline:2px solid var(--vp-c-brand-1);outline-offset:2px}
.query{margin:18px 20px 12px;border:1px solid var(--vp-c-divider);border-radius:10px;padding:10px 14px;color:var(--vp-c-brand-1)}
.query:focus-within{border-color:#cf3f80;box-shadow:0 0 0 3px #cf3f8020}
.query input{flex:1;min-width:0;color:var(--vp-c-text-1);outline:none!important;font-size:17px}
.share{padding-left:12px;border-left:1px solid var(--vp-c-divider)}
.try{flex-wrap:wrap;padding:0 20px 15px;font-size:12px;gap:6px}
.try button:not(.more){background:var(--vp-c-brand-soft);padding:4px 8px;border-radius:6px;font:12px/1.65 Geist,monospace}
.more{margin-left:auto}
.toolbar{display:grid;grid-template-columns:1fr 1.2fr 1fr auto;align-items:center;gap:15px;padding:13px 20px;background:var(--vp-c-bg-soft)}
.toolbar>label{display:flex;align-items:center;gap:6px;color:var(--vp-c-text-2);flex-wrap:wrap;font-size:12px;font-weight:680;min-width:0}
select{display:block;appearance:auto;background:var(--vp-c-bg);padding:7px 8px;width:100%;color:var(--vp-c-text-1);border:1px solid var(--vp-c-divider);border-radius:7px;font-size:13px}
input{accent-color:#b22362;cursor:pointer}
input[type=range]{width:100%;margin:8px 0}
input[type=text]{cursor:text}
.tolerances{display:grid;font-size:12px}
.stats,.pager{justify-content:space-between;font-size:12px;color:var(--vp-c-text-2);padding:13px 20px;font-weight:600}
.stats{border-bottom:1px solid var(--vp-c-divider)}
.products[aria-busy=true]{opacity:.6}
.product{gap:13px;padding:10px 0;margin-inline:20px;border-bottom:1px solid var(--vp-c-divider)}
.product :deep(.art){display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:10px;color:var(--vp-c-brand-1);background:var(--vp-c-brand-soft)}
.product :deep(.art svg[viewBox="0 0 64 64"]){width:37px;height:37px}
mark{color:var(--ks-highlight-text);background:var(--ks-highlight);border-radius:3px}
.price{margin-left:auto;font:13px Geist,monospace}
small{display:block;color:var(--vp-c-text-2);font-size:12px}
.zero{min-height:148px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding:22px}
button:disabled{color:var(--vp-c-text-2);opacity:.6;cursor:default}
@container(max-width:620px){.toolbar{grid-template-columns:1fr 1fr}.query{margin-inline:12px}.try,.stats,.pager,.toolbar{padding-inline:12px}.product{margin-inline:12px}.try .more{margin:0}.query input{font-size:16px}.share{max-width:100px}}
@container(max-width:330px){
  .toolbar{gap:8px}
  .toolbar>label:nth-child(3){grid-column:1/-1;display:grid;grid-template-columns:auto auto 1fr}
  .tolerances{grid-column:1/-1;display:flex;justify-content:space-between;font-size:11px;flex-wrap:wrap}
}
</style>
