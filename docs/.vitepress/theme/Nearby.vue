<script setup>
import { computed, ref } from 'vue'
import { ArrowRight, Coffee, MapPin, RotateCcw, Search } from '@lucide/vue'
import { defaultPlace, placeLink } from '../../shared/places.mjs'
import { usePlaces } from './usePlaces.mjs'
import PlaceMap from './PlaceMap.vue'

const preview = ref(null)
const { state, data, busy, list, error, elapsed, points, patch, placeBindings } = usePlaces(preview)
const fullMap = computed(() => placeLink({ ...state.value, query: state.value.query.trim() }))
const presets = ['late night jazz', 'read a book', 'weekend brunch']
const source = computed(() => ({
  postgres: 'Supabase Postgres',
  offline: 'Offline sample',
  sample: 'Recorded sample',
})[data.value.source])
</script>

<template>
  <section id="nearby" ref="preview" class="wrap how example-card" aria-label="Nearby cafés">
    <div>
      <div class="preview"><MapPin :size="16" /> PostGIS · pgvector</div>
      <h2>Find a spot for late-night jazz</h2>
      <p>Search by meaning, then narrow the results by distance. At 1,000 m, the jazz club comes first. Move the radius to 500 m and the music café takes its place.</p>
      <a class="inline" :href="fullMap">Open the full map and see the code <ArrowRight :size="17" /></a>
    </div>
    <div class="nearby-panel">
      <div class="query-row">
        <label>
          <Search :size="18" />
          <input v-model="state.query" aria-label="Search nearby cafés" maxlength="80"
            autocomplete="off" placeholder="Search nearby cafés" />
        </label>
        <button type="button" class="reset" title="Reset café search" aria-label="Reset café search"
          @click="patch(defaultPlace)"><RotateCcw :size="17" /></button>
      </div>
      <div class="presets" role="group" aria-label="Café searches">
        <button v-for="term in presets" :key="term" type="button" :aria-pressed="state.query === term"
          @click="state.query = term">{{ term }}</button>
      </div>
      <div class="map-results" :aria-busy="busy">
        <PlaceMap compact :input="state" :points="error ? [] : points" :place-bindings="placeBindings"
          @move="patch" />
        <div class="details">
          <label class="radius">
            <span>Radius</span>
            <output>{{ state.radius }} m</output>
            <input v-model.number="state.radius" type="range" min="100" max="1200" step="50"
              aria-label="Café radius" :aria-valuetext="state.radius + ' meters'" />
          </label>
          <div v-if="error" class="message" role="alert">{{ error }}</div>
          <div v-else-if="!points.length" class="message">No places in range. Try a wider radius.</div>
          <div v-else ref="list" class="ranked">
            <button v-for="point in points" :key="point.id" type="button" v-bind="placeBindings(point.id)"
              :data-place="point.id">
              <Coffee :size="15" />
              <span>{{ point.label }}<small>{{ point.distance }} m away</small></span>
            </button>
          </div>
        </div>
      </div>
      <div class="status">
        <span role="status">
          {{ busy ? 'Searching…' : error ? 'Check your search' : points.length + (points.length === 1 ? ' place' : ' places') }}
          <template v-if="!error && !busy && elapsed !== null"> · {{ elapsed }} ms</template>
        </span>
        <span v-if="!error">{{ source }} · {{ data.mode === 'semantic' ? 'Semantic' : 'Keyword' }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.nearby-panel {
  width: 100%;
  max-width: 550px;
  min-width: 0;
  justify-self: center;
  container-type: inline-size;
  background: var(--ks-panel);
  padding: 18px;
  border: 1px solid var(--ks-accent-line);
  border-radius: 20px;
  box-shadow: 0 16px 46px -24px #90325b38, 0 2px 6px #b2285e0c;
}
.query-row, .query-row label, .presets, .status { display: flex; align-items: center; gap: 8px; }
.query-row label, .reset {
  min-width: 0;
  height: 42px;
  border: 1px solid var(--rule);
  border-radius: 10px;
  color: var(--link);
}
.query-row label { flex: 1; padding-inline: 12px; }
.query-row label:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px #cf3f8018; }
.query-row input { flex: 1; min-width: 0; outline: none; font-weight: 650; color: var(--ink); }
button.reset { width: 42px; }
.presets { flex-wrap: wrap; margin-block: 12px 16px; }
.presets button {
  color: var(--muted);
  font: 500 12px/1.6 var(--mono);
  padding: 4px 8px;
  border: 1px solid var(--rule);
  border-radius: 7px;
}
.presets button[aria-pressed=true], button.reset:hover, .presets button:hover {
  color: var(--link);
  background: var(--ks-tint-soft);
  border-color: var(--ks-accent-line);
}
.map-results { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; }
.details { display: flex; flex-direction: column; min-width: 0; height: calc(50cqw - 7.5px); gap: 6px; }
.radius { display: grid; grid-template-columns: 1fr auto; align-items: center; font-size: 13px; font-weight: 700; }
.radius output { color: var(--link); font: 600 12px var(--mono); }
.radius input { grid-column: 1 / -1; margin: 0; width: 100%; height: 25px; accent-color: var(--accent); }
.message, .ranked { overflow: auto; min-height: 0; flex: 1 1 0; font-size: 13px; line-height: 1.4; }
.ranked { position: relative; scrollbar-width: thin; overscroll-behavior: contain; }
.ranked button {
  width: 100%;
  text-align: left;
  justify-content: flex-start;
  display: grid;
  grid-template-columns: 16px 1fr;
  padding: 8px;
  border-radius: 9px;
  font-weight: 660;
}
.ranked button[data-preview][aria-pressed=false] { background: var(--ks-place-hover, #fff1f7); box-shadow: inset 0 0 0 1px #e776aa; }
@media(prefers-reduced-motion:no-preference){.ranked button{transition:box-shadow .14s,background-color .14s,border-color .14s}}
.ranked button[aria-pressed=true] { background: var(--ks-place-selected, #fbddeb); color: var(--ks-link, #92184d); box-shadow: inset 0 0 0 1px #cf3f80; }
.ranked button:focus-visible { outline-offset: -2px; }
.ranked small { display: block; font-size: 11px; font-weight: 530; color: var(--muted); margin-top: 2px; }
.status { justify-content: space-between; flex-wrap: wrap; font-size: 12px; color: var(--muted); margin-top: 14px; }
@container (max-width: 416px) {
  .presets { gap: 5px; }
  .presets button { font-size: 11px; padding: 4px 6px; }
}
@container (max-width: 366px) {
  .presets [aria-pressed=true] { display: none; }
  .map-results > :first-child { width: min(100%, 252px); justify-self: center; }
  .map-results { grid-template-columns: 1fr; }
  .details { height: 168px; }
  .status { font-size: 11px; }
}
</style>
