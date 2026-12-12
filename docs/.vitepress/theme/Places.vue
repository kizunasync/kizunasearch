<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { Coffee, Link2, Music, Search } from '@lucide/vue'
import PlaceMap from './PlaceMap.vue'
import LiveQuery from './LiveQuery.vue'
import { queries, placesConfig, validPlace, interpretPhrase } from '../../shared/places.mjs'
import { usePlaces } from './usePlaces.mjs'

const { state, sent, data, busy, list, error, elapsed, points, patch, placeBindings } = usePlaces()
const labels = { lexical: 'Keyword', semantic: 'Semantic', hybrid: 'Hybrid' }
const output = computed(() => data.value.hits)
const copied = ref('')
const phrase = ref('late night jazz within 500 m')
const proposal = ref(null)
const original = ref(null)
let clear

function suggest() {
  const parsed = interpretPhrase(phrase.value)
  proposal.value = { query: parsed.query, radius: parsed.radius ?? state.value.radius }
}

function confirm() {
  if (!validPlace({ ...state.value, ...proposal.value })) return
  original.value = { ...state.value }
  patch(proposal.value)
  proposal.value = null
}

function restore() {
  state.value = original.value
  original.value = null
}

async function share() {
  const url = new URL(location.href)
  for (const [key, value] of Object.entries(state.value)) url.searchParams.set(key, String(value))
  window.history.replaceState(window.history.state, '', url)
  try {
    await navigator.clipboard.writeText(url.href)
    copied.value = 'Link copied'
  } catch {
    copied.value = 'Copy the address bar'
  }
  clearTimeout(clear)
  clear = setTimeout(() => { copied.value = '' }, 2400)
}

onUnmounted(() => clearTimeout(clear))
</script>

<template>
  <div id="map" class="places">
    <div class="controls">
      <label class="phrase"><Search :size="17" />
        <input v-model="state.query" aria-label="Search cafés" maxlength="80" autocomplete="off" />
      </label>
      <label>Try a phrase
        <select aria-label="Try a phrase" :value="queries.includes(state.query) ? state.query : ''"
          @change="patch({ query: $event.target.value })">
          <option value="" disabled>Custom phrase</option>
          <option v-for="query in queries" :key="query">{{ query }}</option>
        </select>
      </label>
      <div class="mode" role="group" aria-label="Match by">
        <button v-for="(label, kind) in labels" :key="kind" :aria-pressed="state.mode === kind"
          @click="state.mode = kind">{{ label }}</button>
      </div>
      <label>Order
        <select v-model="state.sort">
          <option value="relevance">Best match</option>
          <option value="distance">Nearest first</option>
        </select>
      </label>
    </div>
    <div class="sample" :aria-busy="busy">
      <PlaceMap :input="state" :points="error ? [] : points" :place-bindings="placeBindings" @move="patch"
        @bounds="extent => patch({ extent })" />
      <div class="locations">
        <label class="range">Radius <output>{{ state.radius }} m</output>
          <input v-model.number="state.radius" type="range" min="10" max="2000" step="10"
            :aria-valuetext="state.radius + ' meters'" />
        </label>
        <span class="info" role="status">
          {{ busy ? 'Searching…' : error ? 'Search failed' : points.length + (points.length === 1 ? ' place' : ' places') }}
          <button type="button" @click="share" :disabled="!!error"><Link2 :size="14" />{{ copied || 'Share' }}</button>
        </span>
        <div v-if="error" role="alert">{{ error }}</div>
        <div v-else ref="list" class="place-list">
          <button v-for="c in points" :key="c.id" v-bind="placeBindings(c.id)"
            :data-place="c.id">
            <component :is="/music|jazz/i.test(c.label) ? Music : Coffee" :size="18" />
            <span>{{ c.label }}<small>{{ c.distance }} m from origin</small></span>
          </button>
          <span v-if="!points.length">No matches here. Try a wider radius or another phrase.</span>
        </div>
      </div>
    </div>
    <div v-if="!error" class="source">
      {{ data.source === 'postgres' ? 'Supabase Postgres' : data.source === 'offline' ? 'Offline sample' : 'Recorded sample' }}
      · {{ labels[data.mode] }}<template v-if="elapsed !== null && !busy"> · {{ elapsed }} ms</template>
      <span v-if="!busy && state.mode !== data.mode">This query has no available vector. Choose a preset to compare all modes.</span>
    </div>
    <details class="interpret">
      <summary>Interpret a query</summary>
      <p>Try a sentence ending in a distance. This example extracts meters or kilometers with a rule. You can edit the proposal before searching.</p>
      <form @submit.prevent="suggest">
        <input v-model="phrase" aria-label="Sentence to interpret" maxlength="105" required />
        <button type="submit">Interpret query</button>
      </form>
      <form v-if="proposal" @submit.prevent="confirm">
        <label>Search text <input v-model="proposal.query" required maxlength="80" /></label>
        <label>Radius in meters <input v-model.number="proposal.radius" type="number" min="1" max="2000" required /></label>
        <button type="submit" :disabled="!validPlace({ ...state, ...proposal })">Use these filters</button>
        <span>Only the search text goes to the embedding model in semantic or hybrid mode.</span>
      </form>
      <button v-if="original" type="button" @click="restore">Restore previous search</button>
    </details>
  </div>
  <LiveQuery v-if="!error" :input="sent"
    :response="output" :config="placesConfig" />
</template>

<style scoped>
.places{scroll-margin-top:94px;border:1px solid var(--vp-c-divider);border-radius:15px;overflow:hidden;margin:1.4rem 0;font-size:14px;line-height:1.5;container-type:inline-size}
.controls,.sample{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:16px}
.controls{padding:18px;background:var(--vp-c-bg-soft);border-bottom:1px solid var(--vp-c-divider)}
label,button,.source{font-size:13px;font-weight:650}
.controls label,.mode,.interpret form,.phrase,.info,.info button{display:flex;align-items:center;gap:8px}
.mode{padding:3px;gap:2px;border-radius:9px;background:var(--vp-c-bg);border:1px solid var(--vp-c-divider)}
.mode button{flex:1;padding:6px 8px;border-radius:6px}
.mode button[aria-pressed=true]{background:var(--vp-c-brand-soft);color:var(--vp-c-brand-1)}
.controls label{white-space:nowrap;min-width:0;color:var(--vp-c-text-2)}
.controls select,.interpret input,.controls .phrase{min-width:0;border-radius:9px;background:var(--vp-c-bg);border:1px solid var(--vp-c-divider);padding:9px}
.controls .phrase{color:var(--vp-c-brand-1)}
.phrase input,select,.interpret input{font:600 14px Manrope,system-ui,sans-serif;min-width:0;flex:1;width:100%;color:var(--vp-c-text-1)}
select{appearance:auto}
.sample{padding:18px;align-items:start}
.sample[aria-busy=true] .place-list{opacity:.65}
button{cursor:pointer}
.place-list{max-height:322px;overflow:auto;position:relative;display:grid;gap:6px}
.place-list svg{flex:none}
.locations{display:grid;gap:12px;min-width:0}
.range output{float:right;font-family:Geist,monospace}
input[type=range]{display:block;width:100%;margin:10px 0;accent-color:#b22362}
.place-list button{display:flex;align-items:center;gap:10px;border-radius:9px;padding:10px 12px;text-align:left;font-weight:650;border:1px solid var(--vp-c-divider)}
.place-list button[data-preview][aria-pressed=false] { background: var(--ks-place-hover, #fff1f7); box-shadow: inset 0 0 0 1px #e776aa; }
@media(prefers-reduced-motion:no-preference){.place-list button{transition:box-shadow .14s,background-color .14s,border-color .14s}}
.place-list button[aria-pressed=true]{border-color:#cf3f80;background:var(--ks-place-selected, #fbddeb)}
.info{justify-content:space-between;font-size:13px;font-weight:650}
.info button,.interpret button,summary{color:var(--vp-c-brand-1);cursor:pointer;font-weight:680}
small,.source,.interpret p,.interpret form span{display:block;color:var(--vp-c-text-2);font-weight:500;font-size:12px;line-height:1.6}
.source{padding:0 18px 12px}
.source span{display:block}
summary{font-size:14px;width:fit-content}
.interpret{border-top:1px solid var(--vp-c-divider);padding:14px 18px;background:var(--vp-c-bg-soft)}
.interpret form{flex-wrap:wrap;margin:10px 0}
.interpret form input{min-width:130px}
.interpret label{flex:1}
.interpret input{display:block}
.interpret button{padding:9px;background:var(--vp-c-bg);border:1px solid var(--vp-c-divider);border-radius:9px}
.interpret button:disabled{opacity:.6}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--vp-c-brand-1);outline-offset:2px}
@container(max-width:680px){.controls,.sample{grid-template-columns:minmax(0,1fr);gap:12px}.sample,.controls{padding:14px}.place-list{max-height:235px}.mode button{font-size:12px;padding-inline:4px}.controls .phrase input{font-size:16px}}
</style>
