<script setup>
import { computed, ref } from 'vue'
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, CodeXml, EqualNot, Search, SlidersHorizontal,
} from '@lucide/vue'
import { features, groups, guide, observations, overview, support, tuningExamples } from '../../shared/comparison.mjs'
import { tuningDefaults } from '../../generated/tuning.mjs'
import catalog from '../../generated/products.mjs'
import { segments } from '../../generated/sdk.mjs'
import ToleranceSwitch from './ToleranceSwitch.vue'

defineProps({ compact: Boolean, featuresOnly: Boolean, settingsOnly: Boolean })
const mode = ref('All features')
const selected = ref(0)
const tuningIndex = ref(0)
const fragments = ref(true)
const full = ref(true)
const more = ref(false)
const initialQueries = 9
const queries = computed(() => more.value ? observations : observations.slice(0, initialQueries))
const expanded = ref('')
const icons = { included: Check, configure: SlidersHorizontal, custom: CodeXml, different: EqualNot }
const columns = [
  { id: 'basic', label: 'Supabase full-text search' },
  { id: 'sdk', label: 'KizunaSearch SDK' },
]
const filters = ['All features', 'Key differences', 'Custom matching']
const term = ref('')
const sections = computed(() => {
  const query = term.value.trim().toLowerCase()
  const source = mode.value === 'Key differences' ? [{ label: '', rows: overview }] : groups
  const result = []
  for (const { label, rows } of source) {
    if (!filters.includes(mode.value) && mode.value !== label) continue
    const matches = rows.filter(row => {
      if (mode.value === 'Custom matching' && !row.example) return false
      if (!query) return true
      return Object.keys(row.example ?? {}).some(key => key.includes(query)) ||
        [label, row.name, row.basic.text, row.shared?.text, row.indexed?.text, row.tuned?.text, row.note]
          .join(' ').toLowerCase().includes(query)
    })
    if (matches.length) result.push({ label, rows: matches })
  }
  return result
})
const count = computed(() => sections.value.reduce((sum, group) => sum + group.rows.length, 0))
const labels = {
  basic: 'Supabase full-text search',
  shared: 'KizunaSearch · Both modes',
  indexed: 'KizunaSearch · Indexed search',
  tuned: 'KizunaSearch · Custom matching',
}

function defaultsFor(example) {
  return Object.fromEntries(Object.keys(example).map(key => [key, key === 'fields' ? {} : tuningDefaults[key]]))
}

function formatSettings(value) {
  return Object.keys(value).length > 1 || value.fields
    ? JSON.stringify(value, null, 2)
    : JSON.stringify(value).replace(':', ': ')
}

function showAll() {
  term.value = ''
  changeFilter('All features')
}
const item = computed(() => observations[selected.value])
const variant = computed(() => (full.value ? 'full' : 'off') + (fragments.value ? '' : 'Without'))
const recorded = computed(() => item.value[variant.value])
const explanation = computed(() => item.value[variant.value + 'Why'] ?? (full.value ? item.value.fullWhy : item.value.offWhy))
const examples = computed(() => columns.map(column => {
  const { first, marks, total } = column.id === 'sdk' ? recorded.value :
    { first: item.value.basic[0], total: item.value.basic.length, marks: [] }
  const name = catalog.find(product => String(product.id) === first)?.name ?? ''
  const query = item.value.q
  const prefix = !full.value && marks.length === 1 && marks[0][1] > query.length &&
    name.slice(marks[0][0], marks[0][0] + marks[0][1]).toLowerCase().startsWith(query)
  const ranges = prefix ? [[marks[0][0], query.length]] : marks
  return { ...column, total, prefix, parts: segments(name, ranges) }
}))
const currentTuning = computed(() => tuningExamples[tuningIndex.value])
const tuningSides = computed(() => {
  const example = currentTuning.value
  return ['before', 'after'].map(key => {
    const side = example[key]
    const id = side.ids[0]
    const title = id ? catalog.find(product => String(product.id) === id).name : ''
    return {
      name: side.title,
      total: side.ids.length,
      parts: segments(title, side.marks),
      json: JSON.stringify(side.tuning).replaceAll(',', ', '),
    }
  })
})

function toggleQueries() {
  more.value = !more.value
  if (!more.value && selected.value >= initialQueries) selected.value = 0
}

function changeFilter(next) {
  mode.value = next
  expanded.value = ''
}
</script>

<template>
  <div v-if="settingsOnly" class="ks-compare">
    <section class="tuning" aria-label="How settings change the results">
      <div class="tuning-intro">
        <h3 class="tuning-title">How settings change the results</h3>
        <a href="/search/matching#customize-a-table">Customize a table</a>
      </div>
      <div class="tuning-bar" role="group" aria-label="Settings examples">
        <button
          v-for="(example, index) in tuningExamples" :key="example.label" type="button"
          :aria-pressed="tuningIndex === index" @click="tuningIndex = index"
        >{{ example.label }}</button>
      </div>
      <div aria-live="polite">
        <p class="tuning-query"><span>Query</span> <code>{{ currentTuning.q }}</code></p>
        <div class="tuning-sides">
          <div v-for="side in tuningSides" :key="side.name" class="tuning-side">
            <div class="engine-label">KizunaSearch</div>
            <div class="tuning-meta">
              <strong>{{ side.name }}</strong>
              <span>{{ side.total }} {{ side.total === 1 ? 'match' : 'matches' }}</span>
            </div>
            <div class="tuning-name" v-if="side.total">
              <span><template v-for="(part, index) of side.parts" :key="index"><mark v-if="part.matched">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
            </div>
            <div class="tuning-name tuning-empty" v-else>No matching products</div>
            <pre class="tuning-json">{{ side.json }}</pre>
          </div>
        </div>
        <p class="tuning-why">{{ currentTuning.why }}</p>
      </div>
      <p class="tuning-note">Copy the settings under either result into <code>options.tuning</code> to try that configuration.</p>
    </section>
  </div>
  <div v-else-if="!featuresOnly" class="ks-compare">
    <div class="experiment">
      <div class="query-bar" role="group" aria-label="Recorded search queries">
        <span class="query-label"><Search :size="16" aria-hidden="true" />Query</span>
        <button
          v-for="(sample, index) in queries" :key="sample.q" type="button"
          :aria-pressed="selected === index" @click="selected = index"
        >{{ sample.q }}</button>
        <button class="more-queries" type="button" :aria-expanded="more" @click="toggleQueries">
          {{ more ? 'Show fewer' : (observations.length - initialQueries) + ' more' }}
          <ChevronDown :size="14" aria-hidden="true" />
        </button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div class="samples">
          <div v-for="example in examples" :key="example.id" :class="['result', example.id]">
            <div class="sample-head">
              <strong>{{ example.label }}</strong>
              <span>{{ example.total }} {{ example.total === 1 ? 'match' : 'matches' }}</span>
            </div>
            <div class="sample-name" v-if="example.total">
              <span><template v-for="(part, index) of example.parts" :key="index"><mark v-if="part.matched">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
              <small v-if="example.total > 1">+{{ example.total - 1 }} more</small>
            </div>
            <div class="sample-name no-match" v-else>No matching products</div>
          </div>
        </div>
        <div class="explanation">
          {{ explanation }}
          <template v-if="examples[1].prefix">The preview marks only the prefix. The SDK returns the whole word’s range.</template>
          <span v-if="recorded.missing?.length" class="missing">Unmatched in the first result <code v-for="word in recorded.missing" :key="word">{{ word }}</code></span>
        </div>
      </div>
    </div>
    <div class="comparison-tools">
      <ToleranceSwitch v-model="fragments">Match partial words in KizunaSearch</ToleranceSwitch>
      <ToleranceSwitch v-model="full">Full tolerance</ToleranceSwitch>
      <a :href="compact ? '/compare#repeat-the-test' : '#repeat-the-test'">See the code <ArrowRight :size="14" aria-hidden="true" /></a>
    </div>
    <div class="basis">
      We recorded both searches on 128 products. The switches affect only KizunaSearch.
      See <a :href="guide">Supabase web search</a> and <a href="/search/matching#full-tolerance">Full tolerance</a>.
    </div>
  </div>
  <div v-else class="ks-compare">
    <div class="compare-tools">
      <div class="compare-tabs" role="group" aria-label="Filter comparison rows">
        <button v-for="label in filters" :key="label" type="button"
          :aria-pressed="mode === label" @click="changeFilter(label)">
          {{ label }}<span v-if="label === 'All features'" class="counter">{{ features.length }}</span>
        </button>
        <label class="choose-category" :class="{ selected: !filters.includes(mode) }">
          <select aria-label="Feature category" :value="filters.includes(mode) ? '' : mode"
            @change="changeFilter($event.target.value || 'All features')">
            <option value="">By category</option>
            <option v-for="section in groups" :key="section.label">{{ section.label }}</option>
          </select>
          <ChevronDown :size="15" aria-hidden="true" />
        </label>
      </div>
      <label class="find-feature">
        <Search :size="16" aria-hidden="true" />
        <input v-model="term" type="search" placeholder="Feature or setting" aria-label="Find a feature or setting"
          @input="expanded = ''" />
      </label>
    </div>
    <div class="compare-legend">
      <span v-for="(label, kind) in support" :key="kind">
        <component :is="icons[kind]" :class="kind" :size="16" aria-hidden="true" />{{ label }}
      </span>
      <span class="feature-count" role="status">{{ count }} {{ count === 1 ? 'feature' : 'features' }}</span>
    </div>
    <div v-if="count" class="matrix">
      <table>
        <caption class="sr-compare">Supabase full-text search and the two KizunaSearch matching modes</caption>
        <colgroup><col class="feature-width" /><col /><col /><col /></colgroup>
        <thead>
          <tr>
            <th scope="col">Feature</th>
            <th scope="col"><small>Supabase</small>Full-text search</th>
            <th class="indexed" scope="col"><small>KizunaSearch</small>Indexed search</th>
            <th class="tuned" scope="col"><small>KizunaSearch</small>Custom matching</th>
          </tr>
        </thead>
        <tbody v-for="section in sections" :key="section.label">
          <tr v-if="section.label" class="category">
            <th scope="rowgroup" colspan="4">{{ section.label }}</th>
          </tr>
          <template v-for="feature in section.rows" :key="feature.id">
            <tr class="feature" :data-feature="feature.id" :class="{ active: expanded === feature.id }">
              <th scope="row">
                <button type="button" class="disclosure" :aria-expanded="expanded === feature.id"
                  :aria-controls="'note-' + feature.id" @click="expanded = expanded === feature.id ? '' : feature.id">
                  {{ feature.name }}<ChevronDown :size="15" aria-hidden="true" />
                </button>
              </th>
              <td v-for="id in feature.shared ? ['basic', 'shared'] : ['basic', 'indexed', 'tuned']"
                :key="id" :class="id" :colspan="id === 'shared' ? 2 : 1">
                <span class="cell">
                  <component :is="icons[feature[id].kind]" :class="feature[id].kind" :size="17"
                    role="img" :aria-label="support[feature[id].kind]" />
                  <span>
                    <b class="phone-label">{{ labels[id] }}</b>
                    {{ feature[id].text }}
                  </span>
                </span>
              </td>
            </tr>
            <tr :id="'note-' + feature.id" :hidden="expanded !== feature.id" class="more-info">
              <td colspan="4">
                <div>{{ feature.note }}</div>
                <div v-if="feature.example" class="request-examples">
                  <div><strong>Custom matching defaults</strong><code>{{ formatSettings(defaultsFor(feature.example)) }}</code></div>
                  <div><strong>Example for options.tuning</strong><code>{{ formatSettings(feature.example) }}</code></div>
                </div>
                <div class="compare-links">
                  <a :href="feature.source">{{ feature.source.includes('postgresql.org') ? 'PostgreSQL' : 'Supabase' }} reference <ArrowUpRight :size="14" aria-hidden="true" /></a>
                  <a :href="feature.link">KizunaSearch guide <ArrowRight :size="14" aria-hidden="true" /></a>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-features">No features match this filter. Try a setting name such as <code>prefix</code>.</div>
    <div v-if="mode !== 'All features' || term" class="matrix-end">
      <button type="button" @click="showAll">Show all features</button>
    </div>
  </div>
</template>

<style scoped>
.ks-compare {
  --divider: 1px solid var(--ks-border);
  --pad: clamp(14px, 2cqi, 23px);
  color: var(--ks-text);
  container-type: inline-size;
  font-size: 15px;
  line-height: 1.56;
  margin-block: 26px 8px;
  min-width: 0;
}
.ks-compare * { box-sizing: border-box }
.ks-compare a, .ks-compare button { font: inherit; letter-spacing: normal }
.ks-compare button {
  background: transparent;
  border: 0;
  color: var(--ks-text);
  cursor: pointer;
  text-align: left;
  touch-action: manipulation;
  transition: none;
}
.ks-compare a, .matrix-end button { color: var(--ks-link); font-weight: 700 }
.ks-compare a { text-decoration: underline; text-underline-offset: 3px }
.ks-compare button:focus-visible, .ks-compare a:focus-visible {
  outline: 2px solid var(--ks-focus);
  outline-offset: 2px;
  border-radius: 5px;
}
.ks-compare svg { flex: none }
.experiment, .matrix {
  border: var(--divider);
  border-radius: 16px;
  background: var(--ks-panel);
  overflow: clip;
}
.experiment { box-shadow: 0 7px 24px var(--ks-shadow) }
.query-bar, .compare-tabs, .compare-legend, .query-label, .compare-legend span, .compare-links, .matrix-end {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.query-bar { padding: 15px var(--pad); gap: 8px; border-bottom: var(--divider) }
.query-label { gap: 8px; font-size: 14px; font-weight: 700; margin-right: 6px; color: var(--ks-muted) }
.query-bar button {
  font: 500 13px/1.5 Geist, monospace;
  min-height: 35px;
  background: var(--ks-subtle);
  border: var(--divider);
  border-radius: 8px;
  padding: 6px 11px;
}
.query-bar button:hover, .compare-tabs button:hover { color: var(--ks-link); background: var(--ks-tint-soft) }
.query-bar button[aria-pressed=true] {
  border-color: var(--ks-button);
  background: var(--ks-button);
  color: white;
}
.query-bar .more-queries {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: inherit;
  font-weight: 660;
  border-color: transparent;
  background: transparent;
  color: var(--ks-link);
}
.more-queries[aria-expanded=true] svg { transform: rotate(180deg) }
.comparison-tools, .comparison-tools a { display: flex; gap: 8px; align-items: center }
.comparison-tools { margin-top: 15px; flex-wrap: wrap; column-gap: 24px; font-size: 14px }
.comparison-tools .tolerance { white-space: normal }
.comparison-tools a { margin-left: auto; text-decoration: none }
.comparison-tools a:hover { text-decoration: underline }
.samples { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) }
.result { padding: 18px var(--pad) 24px; min-width: 0 }
.result.sdk { border-left: var(--divider) }
.sample-head, .sample-name, .cell, .compare-links a { display: flex; gap: 9px; align-items: center; flex-wrap: wrap }
.sample-head { justify-content: space-between; color: var(--ks-muted); font-size: 14px; margin-bottom: 12px }
.sample-head span { font: 500 12px/1.6 Geist, monospace }
.sdk .sample-head { color: var(--ks-link) }
.sample-name { font-weight: 760; font-size: clamp(18px, 2.4cqi, 24px); line-height: 1.45; letter-spacing: -.033em }
.sample-name small { color: var(--ks-muted); font-size: 13px; letter-spacing: 0; font-weight: 550 }
.no-match { color: var(--ks-muted); font-weight: 540 }
.sample-name mark { padding: 0; border-radius: 3px; background: var(--ks-highlight); color: var(--ks-highlight-text) }
.missing { display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-top:6px; color:var(--ks-muted); font-size:13px }
.missing code { color:var(--ks-text); background:var(--ks-tint-soft); border:1px solid var(--ks-border); padding:0 5px; border-radius:4px }
.explanation { padding: 13px var(--pad); border-top: var(--divider); font-size: 14px; font-weight: 550 }
.basis { color: var(--ks-muted); line-height: 1.6; margin-top: 7px; font-size: 13px }
.tuning {
  margin-top: 22px;
  border: var(--divider);
  border-radius: 16px;
  background: var(--ks-panel);
  overflow: clip;
  min-width: 0;
}
.tuning-intro, .tuning-bar, .tuning-meta, .tuning-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.tuning-intro { justify-content: space-between; gap: 8px 16px; padding: 14px var(--pad) 0 }
.tuning-title { margin: 0; font-size: 16px; line-height: 1.4; font-weight: 760; color: var(--ks-text) }
.tuning-intro a { font-size: 14px }
.tuning-bar { gap: 8px; padding: 12px var(--pad); border-bottom: var(--divider) }
.tuning-bar button {
  font: 500 13px/1.4 inherit;
  min-height: 35px;
  background: var(--ks-subtle);
  border: var(--divider);
  border-radius: 8px;
  padding: 6px 11px;
}
.tuning-bar button:hover { color: var(--ks-link); background: var(--ks-tint-soft) }
.tuning-bar button[aria-pressed=true] {
  border-color: var(--ks-button);
  background: var(--ks-button);
  color: white;
}
.tuning-query { margin: 0; padding: 12px var(--pad) 0; font-size: 14px; color: var(--ks-muted) }
.tuning-query code {
  font: 500 13px/1.4 Geist, monospace;
  color: var(--ks-text);
  overflow-wrap: anywhere;
}
.tuning-sides { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) }
.tuning-side { min-width: 0; padding: 14px var(--pad) 16px }
.tuning-side + .tuning-side { border-left: var(--divider) }
.engine-label { color: var(--ks-link); font-weight: 700; font-size: 12px; margin-bottom: 5px }
.tuning-meta { justify-content: space-between; gap: 8px; color: var(--ks-muted); font-size: 14px; margin-bottom: 8px }
.tuning-meta strong { color: var(--ks-text); font-weight: 720 }
.tuning-meta span { font: 500 12px/1.5 Geist, monospace }
.tuning-name { font-weight: 760; font-size: clamp(18px, 2.4cqi, 22px); line-height: 1.4; letter-spacing: -.03em; overflow-wrap: anywhere }
.tuning-empty { color: var(--ks-muted); font-weight: 540 }
.tuning-name mark { padding: 0; border-radius: 3px; background: var(--ks-highlight); color: var(--ks-highlight-text) }
.tuning-json {
  margin: 10px 0 0;
  min-width: 0;
  max-width: 100%;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 500 12px/1.45 Geist, monospace;
  color: var(--ks-text);
  background: var(--ks-subtle);
  border-radius: 8px;
  padding: 8px 10px;
}
.tuning-why { margin: 0; padding: 12px var(--pad); border-top: var(--divider); font-size: 14px; font-weight: 550 }
.tuning-note { margin: 0; padding: 0 var(--pad) 14px; color: var(--ks-muted); font-size: 13px; line-height: 1.5 }
.compare-tools, .find-feature { display: flex; align-items: center }
.compare-tools { flex-wrap: wrap; justify-content: space-between; gap: 12px }
.compare-tabs { gap: 4px }
.choose-category { position: relative; display: inline-flex; align-items: center }
.choose-category select {
  appearance: none;
  font: inherit;
  font-size: 14px;
  font-weight: 620;
  color: var(--ks-muted);
  border: 0;
  padding: 9px 30px 9px 12px;
  border-radius: 8px;
  background: var(--ks-panel);
  cursor: pointer;
}
.choose-category svg { position: absolute; right: 10px; pointer-events: none }
.choose-category.selected select { background: var(--ks-tint); color: var(--ks-link) }
.find-feature {
  border: var(--divider);
  border-radius: 9px;
  padding: 0 12px;
  gap: 8px;
  color: var(--ks-muted);
  flex: 1 1 205px;
  max-width: 295px;
}
.find-feature input {
  min-width: 0;
  width: 100%;
  font: inherit;
  font-size: 14px;
  background: transparent;
  border: 0;
  padding: 8px 0;
  color: var(--ks-text);
  outline: none;
}
.find-feature input::placeholder { color: var(--ks-muted); opacity: 1 }
.find-feature:focus-within, .choose-category select:focus-visible { outline: 2px solid var(--ks-focus); outline-offset: 2px }
.feature-count { margin-left: auto; font-variant-numeric: tabular-nums }
.empty-features { padding: 25px; border: var(--divider); border-radius: 12px; text-align: center }
.compare-tabs button {
  font-size: 14px;
  font-weight: 620;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ks-muted);
  border-radius: 8px;
  padding: 8px 12px;
}
.compare-tabs button[aria-pressed=true] { color: var(--ks-link); background: var(--ks-tint); font-weight: 760 }
.counter { font: 500 12px Geist, monospace }
.compare-legend { gap: 7px 22px; color: var(--ks-muted); font-size: 13px; margin: 20px 2px 13px }
.compare-legend span { gap: 6px }
.included { color: var(--ks-success); stroke-width: 2.5 }
.configure { color: var(--ks-link) }
.custom, .different { color: var(--ks-muted) }
.ks-compare table {
  width: 100%;
  display: table;
  border: none;
  border-collapse: separate;
  border-spacing: 0;
  margin: 0;
  table-layout: fixed;
  font-size: clamp(14px, 1.5cqi, 15px);
}
.feature-width { width: 21% }
.matrix { --pad: clamp(12px, 1.6cqi, 18px) }
@media (min-width: 960px) {
  .matrix thead { position: sticky; top: var(--vp-nav-height, 64px); z-index: 1 }
  .disclosure { scroll-margin-top: calc(var(--vp-nav-height, 64px) + 90px) }
}
.ks-compare tr, .ks-compare :is(th,td) {
  background: transparent;
  border: none;
  margin: 0;
  color: var(--ks-text);
  text-align: left;
}
.ks-compare :is(th,td) { vertical-align: middle; padding: 16px var(--pad); border-bottom: var(--divider) }
.ks-compare thead th { font-weight: 780; background: var(--ks-soft) }
.ks-compare thead small { display: block; font-size: 12px; font-weight: 580 }
.matrix .indexed, .matrix .shared { background: var(--ks-subtle) }
.matrix .tuned { background: var(--ks-tint-soft); border-left: var(--divider) }
.matrix thead :is(.indexed, .tuned) { background: var(--ks-tint); color: var(--ks-link) }
.ks-compare .category th { font-weight: 750; padding-block: 10px; background: var(--ks-soft); color: var(--ks-muted); font-size: 13px }
.ks-compare .feature th { padding-block: 0; overflow-wrap: anywhere }
.ks-compare .feature td { overflow-wrap: anywhere; font-weight: 500; line-height: 1.5 }
.cell { flex-wrap: nowrap; align-items: flex-start }
.cell svg { margin-top: .18em }
.disclosure { display: flex; width: 100%; gap: 9px; align-items: center; justify-content: space-between; padding: 15px 0; font-weight: 710 !important }
.disclosure svg { color: var(--ks-muted); transition: transform .18s ease }
.disclosure:hover, .disclosure[aria-expanded=true] { color: var(--ks-link) }
.disclosure[aria-expanded=true] svg { transform: rotate(180deg); color: inherit }
.ks-compare .more-info td { color: var(--ks-muted); background: var(--ks-subtle); padding-block: 22px }
.request-examples {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 16px;
  font-size: 13px;
}
.request-examples strong { display: block; margin-bottom: 5px; color: var(--ks-text) }
.request-examples code {
  display: block;
  background: var(--ks-panel);
  color: var(--ks-text);
  border: var(--divider);
  border-radius: 8px;
  padding: 10px 12px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  font: 500 13px/1.65 Geist, monospace;
}
.compare-links { font-size: 13px; gap: 10px 24px; margin-top: 13px }
.compare-links a { gap: 5px; text-decoration: none }
.compare-links a:hover { text-decoration: underline }
.ks-compare tbody:last-child tr:nth-last-child(2):not(.active) > *,
.ks-compare tbody:last-child .more-info:last-child td { border-bottom: 0 }
.matrix-end { justify-content: flex-end; gap: 8px; color: var(--ks-muted); margin-top: 15px; font-size: 14px }
.sr-compare { position: absolute; width: 1px; height: 1px; overflow: hidden; white-space: nowrap; clip-path: inset(50%) }
.phone-label, .ks-compare [hidden] { display: none }
@container (max-width: 810px) {
  .compare-tabs { gap: 1px }
  .compare-tabs button, .choose-category select { font-size: 13px; padding-inline: 8px }
  .choose-category select { padding-right: 24px; max-width: 135px }
  .find-feature { max-width: none; flex-basis: 204px }
  .matrix { --pad: 10px }
  .cell { gap: 6px }
  .cell svg { width: 15px }
  .disclosure { gap: 4px }
}
@container (max-width: 730px) {
  .find-feature input { font-size: 16px }
  .query-label { display: none }
  .sample-head { gap: 2px; flex-direction: column; align-items: flex-start }
  .compare-legend { gap: 6px 14px }
}
@container (max-width: 610px) {
  .samples, .tuning-sides { grid-template-columns: minmax(0, 1fr) }
  .result.sdk, .tuning-side + .tuning-side { border-left: 0; border-top: var(--divider) }
  .result { padding-block: 13px 15px }
  .sample-head { flex-direction: row; align-items: center; margin-bottom: 7px; gap: 4px 10px }
  .sample-head strong { font-size: 13px }
  .request-examples { grid-template-columns: 1fr }
  .ks-compare table, .matrix tbody, .matrix th, .matrix td { display: block; width: 100% }
  .matrix tr:not([hidden]) { display: block }
  .matrix thead { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden }
  .matrix .category th { padding: 15px; font-size: 14px }
  .ks-compare .feature th { border-bottom: 0 }
  .matrix .feature .basic { border-bottom: 0; padding-block: 0 14px }
  .matrix .feature :is(.shared, .indexed, .tuned) { padding-block: 13px 15px; border-left: 0 }
  .matrix .feature .indexed { border-bottom: 0 }
  .matrix .feature :is(th,td) { padding-inline: 15px }
  .disclosure { padding-block: 15px 10px; font-size: 15px !important }
  .phone-label { display: block; margin-bottom: 2px; font-size: 12px; color: var(--ks-muted) }
  .matrix :is(.shared, .indexed, .tuned) .phone-label { color: var(--ks-link) }
  .compare-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100% }
  .compare-tabs button, .choose-category select { justify-content: center; text-align: center; width: 100%; min-height: 42px; font-size: 13px }
  .choose-category select { max-width: none }
  .feature-count { margin-left: 0 }
  .query-bar button, .tuning-bar button { padding: 6px 9px; font-size: 12px }
  .comparison-tools { font-size: 13px }
  .compare-legend { font-size: 12px; margin-top: 14px }
  .matrix-end { font-size: 13px }
}
@media (prefers-reduced-motion: reduce) {
  .disclosure svg { transition: none }
}
</style>
