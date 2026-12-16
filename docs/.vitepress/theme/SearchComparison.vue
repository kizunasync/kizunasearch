<script setup>
import { computed, ref } from 'vue'
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, CodeXml, EqualNot, Search, SlidersHorizontal,
} from '@lucide/vue'
import { features, groups, guide, observations, overview, support, tuningExamples } from '../../shared/comparison.mjs'
import catalog from '../../generated/products.mjs'

defineProps({ compact: Boolean })
const mode = ref('All features')
const selected = ref(0)
const tuningIndex = ref(0)
const fragments = ref(true)
const more = ref(false)
const initialQueries = 6
const queries = computed(() => more.value ? observations : observations.slice(0, initialQueries))
const expanded = ref('')
const icons = { included: Check, configure: SlidersHorizontal, custom: CodeXml, different: EqualNot }
const columns = [
  { id: 'basic', label: 'Supabase full-text search' },
  { id: 'sdk', label: 'KizunaSearch SDK' },
]
const filters = ['Key differences', 'All features', ...groups.map(group => group.label)]
const sections = computed(() => {
  if (mode.value === 'Key differences') return [{ label: '', rows: overview }]
  if (mode.value === 'All features') return groups
  return groups.filter(section => section.label === mode.value)
})
const item = computed(() => observations[selected.value])
const examples = computed(() => columns.map(column => {
  const fallback = column.id === 'sdk' && !fragments.value
  const ids = fallback ? item.value.standard : item.value[column.id]
  if (!ids.length) return { ...column, total: 0, parts: [] }
  const first = column.id === 'sdk' ? item.value.lead ?? ids[0] : ids[0]
  const title = catalog.find(product => String(product.id) === first).name
  const offsets = column.id === 'basic' ? [] : fallback ? item.value.standardMarks : item.value.marks
  return { ...column, total: ids.length, parts: markedParts(title, offsets) }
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
      parts: id ? markedParts(title, side.marks) : [],
      json: JSON.stringify(side.tuning).replaceAll(',', ', '),
    }
  })
})

function markedParts(title, ranges) {
  const chars = Array.from(title)
  const parts = []
  let offset = 0
  for (const [start, length] of ranges) {
    if (start > offset) parts.push({ text: chars.slice(offset, start).join('') })
    parts.push({ text: chars.slice(start, start + length).join(''), marked: true })
    offset = start + length
  }
  if (offset < chars.length) parts.push({ text: chars.slice(offset).join('') })
  return parts
}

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
  <div class="ks-compare">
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
              <span><template v-for="(part, index) of example.parts" :key="index"><mark v-if="part.marked">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
              <small v-if="example.total > 1">+{{ example.total - 1 }} more</small>
            </div>
            <div class="sample-name no-match" v-else>No matching products</div>
          </div>
        </div>
        <div class="explanation">{{ fragments ? item.why : item.without }}</div>
      </div>
    </div>
    <div class="comparison-tools">
      <label class="fragments">
        <input type="checkbox" role="switch" v-model="fragments" />
        Match partial words in KizunaSearch
      </label>
      <a :href="compact ? '/compare#repeat-the-test' : '#repeat-the-test'">See the code <ArrowRight :size="14" aria-hidden="true" /></a>
    </div>
    <div class="basis">
      Recorded on the same 128 products using <a :href="guide">Supabase web search</a> in English
      and KizunaSearch with <a href="/search/matching">partial words</a> on and off.
      Both installations use the standard matching rules.
    </div>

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
            <div class="tuning-meta">
              <strong>{{ side.name }}</strong>
              <span>{{ side.total }} {{ side.total === 1 ? 'match' : 'matches' }}</span>
            </div>
            <div class="tuning-name" v-if="side.total">
              <span><template v-for="(part, index) of side.parts" :key="index"><mark v-if="part.marked">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
            </div>
            <div class="tuning-name tuning-empty" v-else>No matching products</div>
            <pre class="tuning-json">{{ side.json }}</pre>
          </div>
        </div>
        <p class="tuning-why">{{ currentTuning.why }}</p>
      </div>
      <p class="tuning-note">We enabled custom matching on the same 128 products. Each search overrides only the settings shown in options.tuning.</p>
    </section>

    <template v-if="!compact">
      <div class="compare-tabs" role="group" aria-label="Filter comparison rows">
        <button v-for="label in filters" :key="label" type="button"
          :aria-pressed="mode === label" @click="changeFilter(label)">
          {{ label }}<span v-if="label === 'All features'" class="counter">{{ features.length }}</span>
        </button>
      </div>
      <div class="compare-legend">
        <span v-for="(label, kind) in support" :key="kind">
          <component :is="icons[kind]" :class="kind" :size="16" aria-hidden="true" />{{ label }}
        </span>
      </div>
      <div class="matrix">
        <table>
          <caption class="sr-compare">Basic Supabase full-text search and KizunaSearch with its generated database functions</caption>
          <colgroup><col class="feature-width" /><col /><col /></colgroup>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">Supabase full-text search</th>
              <th class="sdk" scope="col"><span>KizunaSearch SDK</span><small>With generated SQL</small></th>
            </tr>
          </thead>
          <tbody v-for="section in sections" :key="section.label">
            <tr v-if="section.label" class="category">
              <th scope="rowgroup" colspan="3">{{ section.label }}</th>
            </tr>
            <template v-for="feature in section.rows" :key="feature.id">
              <tr class="feature" :data-feature="feature.id" :class="{ active: expanded === feature.id }">
                <th scope="row">
                  <button type="button" class="disclosure" :aria-expanded="expanded === feature.id"
                    :aria-controls="'note-' + feature.id" @click="expanded = expanded === feature.id ? '' : feature.id">
                    {{ feature.name }}<ChevronDown :size="15" aria-hidden="true" />
                  </button>
                </th>
                <td v-for="column in columns" :key="column.id" :class="column.id">
                  <span class="cell">
                    <component :is="icons[feature[column.id].kind]" :class="feature[column.id].kind" :size="17" aria-hidden="true" />
                    <span>
                      <b class="phone-label">{{ column.label }}</b>
                      <span class="sr-compare">{{ support[feature[column.id].kind] }}. </span>
                      {{ feature[column.id].text }}
                    </span>
                  </span>
                </td>
              </tr>
              <tr :id="'note-' + feature.id" :hidden="expanded !== feature.id" class="more-info">
                <td colspan="3">
                  <div>{{ feature.note }}</div>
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
      <div v-if="mode !== 'All features'" class="matrix-end">
        <button type="button" @click="changeFilter('All features')">Show all features</button>
      </div>
    </template>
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
.comparison-tools, .comparison-tools a, .fragments { display: flex; gap: 8px; align-items: center }
.comparison-tools { margin-top: 15px; flex-wrap: wrap; justify-content: space-between; font-size: 14px }
.comparison-tools a { text-decoration: none }
.comparison-tools a:hover { text-decoration: underline }
.fragments { line-height: 1.4; font-weight: 620; cursor: pointer; min-height: 30px }
.fragments input {
  cursor: pointer;
  position: relative;
  flex: none;
  appearance: none;
  margin: 0;
  padding: 0;
  width: 34px;
  height: 20px;
  background: var(--ks-muted);
  border-radius: 12px;
}
.fragments input:checked { background: var(--ks-button) }
.fragments input:focus-visible { outline: 2px solid var(--ks-focus); outline-offset: 3px }
.fragments input::before {
  content: '';
  position: absolute;
  width: 14px;
  height: 14px;
  left: 3px;
  top: 3px;
  border-radius: 100%;
  background: white;
}
.fragments input:checked::before { transform: translateX(14px) }
@media (forced-colors: active) {
  .fragments input { appearance: auto }
  .fragments input::before { content: none }
}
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
.compare-tabs { gap: 6px; margin-top: 28px }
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
.feature-width { width: 25% }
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
.ks-compare .sdk { background: var(--ks-tint-soft) }
.ks-compare thead .sdk { background: var(--ks-tint); color: var(--ks-link) }
.ks-compare .category th { font-weight: 750; padding-block: 10px; background: var(--ks-soft); color: var(--ks-muted); font-size: 13px }
.ks-compare .feature th { padding-block: 0 }
.ks-compare .feature td { font-weight: 500; line-height: 1.5 }
.cell { flex-wrap: nowrap; align-items: flex-start }
.cell svg { margin-top: .18em }
.disclosure { display: flex; width: 100%; gap: 9px; align-items: center; justify-content: space-between; padding: 15px 0; font-weight: 710 !important }
.disclosure svg { color: var(--ks-muted); transition: transform .18s ease }
.disclosure:hover, .disclosure[aria-expanded=true] { color: var(--ks-link) }
.disclosure[aria-expanded=true] svg { transform: rotate(180deg); color: inherit }
.ks-compare .more-info td { color: var(--ks-muted); background: var(--ks-subtle); padding-block: 22px }
.compare-links { font-size: 13px; gap: 10px 24px; margin-top: 13px }
.compare-links a { gap: 5px; text-decoration: none }
.compare-links a:hover { text-decoration: underline }
.ks-compare tbody:last-child tr:nth-last-child(2):not(.active) > *,
.ks-compare tbody:last-child .more-info:last-child td { border-bottom: 0 }
.matrix-end { justify-content: flex-end; gap: 8px; color: var(--ks-muted); margin-top: 15px; font-size: 14px }
.sr-compare { position: absolute; width: 1px; height: 1px; overflow: hidden; white-space: nowrap; clip-path: inset(50%) }
.phone-label, .ks-compare [hidden] { display: none }
@container (max-width: 730px) {
  .ks-compare .feature-width { width: 29% }
  .ks-compare :is(th,td) { padding-inline: 12px }
  .query-label { display: none }
  .compare-tabs { gap: 4px }
  .compare-tabs button { font-size: 13px; padding: 8px 10px }
  .sample-head { gap: 2px; flex-direction: column; align-items: flex-start }
  .compare-legend { gap: 6px 14px }
}
@container (max-width: 610px) {
  .samples, .tuning-sides { grid-template-columns: minmax(0, 1fr) }
  .result.sdk, .tuning-side + .tuning-side { border-left: 0; border-top: var(--divider) }
  .result { padding-block: 13px 15px }
  .sample-head { flex-direction: row; align-items: center; margin-bottom: 7px; gap: 4px 10px }
  .sample-head strong { font-size: 13px }
  .ks-compare table, .matrix tbody, .matrix th, .matrix td { display: block; width: 100% }
  .matrix tr:not([hidden]) { display: block }
  .matrix thead { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden }
  .matrix .category th { padding: 15px; font-size: 14px }
  .ks-compare .feature th { border-bottom: 0 }
  .matrix .feature .basic { border-bottom: 0; padding-block: 0 14px }
  .matrix .feature .sdk { padding-block: 13px 15px }
  .matrix .feature :is(th,td) { padding-inline: 15px }
  .disclosure { padding-block: 15px 10px; font-size: 15px !important }
  .phone-label { display: block; margin-bottom: 2px; font-size: 12px; color: var(--ks-muted) }
  .sdk .phone-label { color: var(--ks-link) }
  .query-bar button, .tuning-bar button { padding: 6px 9px; font-size: 12px }
  .comparison-tools { font-size: 13px }
  .compare-legend { font-size: 12px; margin-top: 14px }
  .matrix-end { font-size: 13px }
}
@media (prefers-reduced-motion: reduce) {
  .disclosure svg { transition: none }
}
</style>
