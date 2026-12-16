<script setup>
import { tuningDefaults } from '../../generated/tuning.mjs'
import { wordColumn } from '../../generated/lifecycle.mjs'
import SchemaImport from './SchemaImport.vue'
import { readSchema } from './schema-input.mjs'
import ColumnTip from './ColumnTip.vue'
import { columnHelp } from './column-help.mjs'
import PairedReview from './PairedReview.vue'
import { pairedCall } from './paired.mjs'
import RefreshPanel from './RefreshPanel.vue'
import FrameworkTabs from './FrameworkTabs.vue'
import { computed, ref, watch, onMounted } from 'vue'
import { ArrowRight, ArrowLeft, Copy, Database, Table2, KeyRound, ShieldCheck, Download, Lock, Search, Check, Box, ChevronRight, SquareTerminal } from '@lucide/vue'
import { catalogSQL, inspect, fieldType, plan, fromCatalog, projectURL } from '../../generated/planner.mjs'
import { version } from '../../generated/release.mjs'

const ready = ref(false)
const mode = ref('sql')
const action = ref('setup')
const geo = ref('')
const vector = ref('')
const proximity = ref(false)
const filters = ref(false)
const fragments = ref(false)
const help = [
  ['Column', 'The column name in your Supabase table. The primary key always appears as the result ID.'],
  ['Type', 'The PostgreSQL type determines which comparisons the search function can use.'],
  ['Matching', 'Words match text. Numbers and dates also support ranges. A display-only field has no search index.'],
  ['Search', 'Index this column so a query can match its value. A match can reveal information even when the value is hidden.'],
  ['In results', 'Send this value to your app in each result. For example, show a price without searching it.']
]
const tip = ref(null)
const terminal = ref(false)
const paired = ref(null)
const pin = ref('')
const locked = ref(false)
const reloadError = ref('')
const managed = ref(false)
const projects = ref([])
const project = ref('')
async function local(path, method = 'POST') {
  const response = await fetch('/connect/' + path, { method, cache: 'no-store', redirect: 'error' })
  if (!response.ok) throw Error('Reconnect your Supabase account to read the project schema.')
  return response.json()
}
onMounted(async () => {
  ready.value = true
  if (location.origin !== 'http://127.0.0.1:64421') return
  try {
    const status = await local('status','GET')
    managed.value = status.configured
    if (status.terminal) {
      terminal.value = true
      paired.value = status.paired ?? null
      mode.value = 'terminal'
    } else if (status.connected) {
      mode.value = 'managed'
      projects.value = await local('projects')
    }
  } catch (e) { sourceError.value = e.message }
})
async function signOut() {
  try {
    await local('logout')
    projects.value = []
    project.value = ''
  } catch (e) { sourceError.value = e.message }
}
const url = ref('')
const publishable = ref('')
const schemaJSON = ref('')
const imported = computed(() => readSchema(schemaJSON.value, fromCatalog))
const busy = ref(false)
const sourceError = ref('')
const source = ref('')
const connectedTarget = computed(() => paired.value?.target === source.value)
const tables = ref([])
const filter = ref('')
const selected = ref(null)
const active = computed(() => tables.value.find(t => t.name === selected.value))
const visible = computed(() => tables.value.filter(t => t.name.toLowerCase().includes(filter.value.toLowerCase())))
const key = ref('')
const search = ref([])
const weights = ref({})
const conditions = ref({})
const flags = computed(() => active.value?.columns.filter(c => fieldType(c.type)?.type === 'bool') ?? [])
const fixed = computed(() => Object.fromEntries(
  Object.entries(conditions.value).filter(([, value]) => typeof value === 'boolean')
))
const conditionLabel = computed(() => Object.entries(fixed.value)
  .map(([name, value]) => name + ' is ' + value).join(' and '))
const selectedWeights = computed(() => Object.fromEntries(
  search.value.map(name => [name, Object.hasOwn(weights.value, name) ? weights.value[name] : 1])
))
const tuning = ref()
const wordFields = computed(() => {
  const columns = active.value?.columns ?? []
  return search.value.filter(name => {
    const column = columns.find(item => item.name === name)
    const kind = column && fieldType(column.type)
    return wordColumn(kind?.type)
  })
})
const tuningSpecs = [
  { key: 'matching', label: 'Matching', kind: 'select', help: 'Drop shortens a query when too few rows match. Fill adds partial matches while there’s room. Best keeps the strongest group. All requires every word.', options: [['fill', 'Fill'], ['best', 'Best'], ['all', 'All'], ['drop', 'Drop']] },
  { key: 'prefix', label: 'Prefix', kind: 'select', help: 'Every word can be a prefix, only the last word can, or each word must be whole. The default is the last word.', options: [['true', 'Every word'], ['false', 'Whole words'], ['last', 'Last word']], parse: raw => raw === 'true' ? true : raw === 'false' ? false : 'last' },
  { key: 'min_len_1typo', label: 'One-typo length', kind: 'number', min: 1, max: 80, help: 'Shortest word that can have one typo. Use a whole number from 1 to 80. The default is 4, and it cannot exceed the two-typo length.' },
  { key: 'min_len_2typo', label: 'Two-typo length', kind: 'number', min: 1, max: 80, help: 'Shortest word that can have two typos. Use a whole number from 1 to 80. The default is 7, and it cannot be below the one-typo length.' },
  { key: 'max_typos', label: 'Max typos', kind: 'select', help: 'Most typos allowed in one word. Choose 0, 1, or 2. The default is 2.', options: [['0', '0'], ['1', '1'], ['2', '2']], parse: raw => Number(raw) },
  { key: 'numeric_typos', label: 'Numeric typos', kind: 'boolean', help: 'Allow spelling corrections in strings of digits. Numeric columns still use typed comparisons.' },
  { key: 'typo_tokens_threshold', label: 'When to try corrections', kind: 'number', min: 0, max: 100, help: 'Try a correction when fewer than this many rows match. Zero disables corrections.' },
  { key: 'drop_tokens_threshold', label: 'Drop token threshold', kind: 'number', min: 0, max: 100, help: 'Words are dropped only when the full query falls short of this count. Use a whole number from 0 to 100. The default is 1.' },
  { key: 'drop_tokens_mode', label: 'Drop direction', kind: 'select', help: 'Drop words from the right, from the left, or from both ends. The default is right to left.', options: [['right_to_left', 'Right to left'], ['left_to_right', 'Left to right'], ['both_sides', 'Both sides']] },
  { key: 'split_join', label: 'Split and join', kind: 'select', help: 'Off skips joined and split words. Fallback tries them when nothing matches every word. Always tries them even when the query already matches. The default is fallback.', options: [['off', 'Off'], ['fallback', 'Fallback'], ['always', 'Always']] },
  { key: 'punctuation', label: 'Punctuation', kind: 'select', help: 'Join removes punctuation. Split treats it as a space. Keep requires the symbol to match.', options: [['join', 'Join'], ['split', 'Split'], ['keep', 'Keep']] },
  { key: 'accents', label: 'Accents', kind: 'select', help: 'Fold matches letters with or without accents. Preserve keeps them different. The default is fold.', options: [['fold', 'Fold'], ['preserve', 'Preserve']] },
  { key: 'operators', label: 'Operators', kind: 'boolean', help: 'Allow an exact quoted phrase and a whole-word exclusion. The default is on.' },
  { key: 'highlights', label: 'Highlights', kind: 'select', help: 'Literal marks the typed text, token marks the matched word, and off returns empty ranges. The default is token.', options: [['literal', 'Literal'], ['token', 'Token'], ['off', 'Off']] },
  { key: 'tie_break', label: 'Tie break', kind: 'select', help: 'When scores tie, sort the primary key ascending or descending. The default is ascending.', options: [['asc', 'Ascending'], ['desc', 'Descending']] },
  { key: 'max_candidates', label: 'Max candidates', kind: 'number', min: 0, max: 100, help: 'Limit the number of distinct prefix and typo spellings per word. Zero keeps all spellings.' },
]
function payloadTuning() {
  const settings = tuning.value
  if (!settings?.fields) return settings
  const fields = Object.fromEntries(Object.entries(settings.fields).filter(([name]) => wordFields.value.includes(name)))
  return { ...settings, fields }
}
function shownTuning(spec) {
  const value = tuning.value?.[spec.key] ?? tuningDefaults[spec.key]
  return spec.kind === 'select' ? String(value) : value
}
function setTuning(spec, event) {
  if (tuning.value === undefined) return
  const raw = spec.kind === 'boolean' ? event.target.checked : event.target.value
  let value = raw
  if (spec.kind === 'number') {
    const parsed = Number(raw)
    if (raw === '' || !Number.isInteger(parsed) || parsed < spec.min || parsed > spec.max) {
      event.target.value = shownTuning(spec)
      return
    }
    value = parsed
  } else if (spec.parse) value = spec.parse(raw)
  tuning.value = { ...tuning.value, [spec.key]: value }
}
function fieldShown(name, prop) {
  return String(tuning.value?.fields?.[name]?.[prop] ?? '')
}
function setField(name, prop, raw) {
  if (tuning.value === undefined) return
  const saved = { ...(tuning.value.fields ?? {}) }
  const entry = { ...(saved[name] ?? {}) }
  if (raw === '') delete entry[prop]
  else if (prop === 'prefix') entry.prefix = raw === 'true' ? true : raw === 'false' ? false : 'last'
  else entry.max_typos = Number(raw)
  if (Object.keys(entry).length) saved[name] = entry
  else delete saved[name]
  const next = { ...tuning.value }
  if (Object.keys(saved).length) next.fields = saved
  else delete next.fields
  tuning.value = next
}
function toggleTuning(on) {
  tuning.value = on ? (tuning.value ?? {}) : undefined
}
function clearTuning() {
  tuning.value = undefined
}
const tuningLabel = computed(() => {
  if (!tuning.value) return 'Off'
  return Object.keys(payloadTuning()).length ? 'Custom' : 'Defaults'
})
const fields = ref([])
const roles = ref(['authenticated'])
const review = ref(false)
const pane = ref(null)
watch([review, selected], () => pane.value?.scrollTo(0, 0), { flush: 'post' })
const copied = ref('')
const editor = computed(() => source.value.endsWith('.supabase.co')
  ? 'https://supabase.com/dashboard/project/' + new URL(source.value).hostname.split('.')[0] + '/sql/new'
  : 'https://supabase.com/dashboard')
const draft = computed(() => {
  if (!active.value) return {}
  if (action.value === 'delete') {
    try { return plan(active.value.installed, 'delete') }
    catch (e) { return { error: e.message } }
  }
  if (active.value.rls === false) return { error: 'This table has row security turned off. Review its policies before configuring search.' }
  if (!key.value) return { error: 'Select the primary key.' }
  if (Object.keys(fixed.value).some(name => !flags.value.some(c => c.name === name))) {
    return { error: 'A fixed condition refers to a missing column. Check the selection or clear the conditions.' }
  }
  try {
    const types = Object.fromEntries(active.value.columns.map(c => [c.name, c.type]))
    const explicitTuning = payloadTuning()
    return plan({ table: active.value.name, key: key.value, search: search.value, weights: selectedWeights.value, where: fixed.value, types, return: fields.value, roles: roles.value,
      geo: geo.value || undefined, vector: vector.value || undefined, filters: filters.value, fragments: fragments.value, proximity: proximity.value,
      ...(explicitTuning !== undefined ? { tuning: explicitTuning } : {}) },
      action.value, active.value.installed)
  } catch (e) { return { error: e.message } }
})
const reviewedTuningText = computed(() => {
  const settings = draft.value.config?.tuning
  if (!settings) return ''
  return Object.keys(settings).length ? JSON.stringify(settings) : 'Defaults'
})

const drafts = new Map()
function choose(t) {
  if (locked.value) return
  reloadError.value = ''
  if (selected.value) {
    drafts.set(selected.value, {
      key:key.value, search:[...search.value], weights:selectedWeights.value, where:fixed.value, return:[...fields.value], roles:[...roles.value],
      geo:geo.value, vector:vector.value, filters:filters.value, fragments:fragments.value, proximity:proximity.value,
      tuning: tuning.value
    })
  }
  selected.value = t.name
  const config = drafts.get(t.name) ?? t.installed
  key.value = config?.key ?? t.key
  action.value = t.installed ? 'edit' : 'setup'
  fields.value = [...(config?.return ?? [])]
  search.value = [...(config?.search ?? [])]
  weights.value = { ...config?.weights }
  tuning.value = config?.tuning
  conditions.value = { ...config?.where }
  roles.value = [...(config?.roles ?? ['authenticated'])]
  geo.value = config?.geo ?? ''
  vector.value = config?.vector ?? ''
  proximity.value = config?.proximity ?? false
  filters.value = config?.filters ?? false
  fragments.value = config?.fragments ?? false
  tip.value = null
  review.value = false
  copied.value = ''
}
function load(list, label) {
  tables.value = list
  source.value = label
  choose(list[0])
}
async function refreshTable() {
  if (locked.value || !connectedTarget.value) return
  const name = selected.value
  reloadError.value = ''
  locked.value = true
  try {
    const list = await pairedCall('tables')
    drafts.delete(name)
    selected.value = null
    tables.value = list
    locked.value = false
    filter.value = ''
    choose(list.find(t => t.name === name) ?? list[0])
  } catch (e) {
    reloadError.value = e.message
  } finally {
    locked.value = false
  }
}
async function endSession() {
  busy.value = true
  try {
    await pairedCall('logout')
    paired.value = null
    sourceError.value = ''
    mode.value = 'sql'
  } catch (e) {
    sourceError.value = e.message
  } finally {
    busy.value = false
  }
}
async function connect() {
  busy.value = true
  sourceError.value = ''
  try {
    if (mode.value === 'terminal') {
      if (!paired.value) paired.value = await pairedCall('pair', { code: pin.value.trim() })
      pin.value = ''
      load(await pairedCall('tables'), paired.value.target)
    } else if (mode.value === 'managed') {
      load(await local('tables?ref=' + encodeURIComponent(project.value)), 'https://' + project.value + '.supabase.co')
    } else if (mode.value === 'api') {
      const host = projectURL(url.value)
      load(await inspect(host, publishable.value.trim()), host)
    } else {
      if (!imported.value.tables.length) return
      load(imported.value.tables, 'Imported schema')
      schemaJSON.value = ''
    }
  } catch (e) {
    sourceError.value = e instanceof TypeError ? 'The Data API could not be reached. Try importing the schema from SQL Editor.' : e.message
  } finally {
    busy.value = false
    pin.value = ''
    publishable.value = ''
  }
}
function sample() {
  load([
    { name: 'products', key: 'id', rls: true, columns: [
      { name: 'id', type: 'integer' }, { name: 'name', type: 'text' },
      { name: 'brand', type: 'text' }, { name: 'price', type: 'numeric(12,2)' },
      { name: 'published', type: 'boolean' }, { name: 'released_on', type: 'date' }
    ] },
    { name: 'articles', key: 'id', rls: true, columns: [
      { name: 'id', type: 'uuid' }, { name: 'title', type: 'text' },
      { name: 'body', type: 'text' }, { name: 'created_at', type: 'timestamp' },
      { name: 'embedding', type: 'extensions.vector(384)' }, { name: 'published', type: 'boolean' }
    ] }
  ], 'Sample project')
  search.value = ['name']
  fields.value = ['name', 'brand']
}
function disconnect() {
  drafts.clear()
  tables.value = []
  selected.value = null
  filter.value = ''
  url.value = ''
  source.value = ''
  sourceError.value = ''
  schemaJSON.value = ''
  copied.value = ''
  review.value = false
}
async function copy(text, name) {
  try { await navigator.clipboard.writeText(text); copied.value = name }
  catch { copied.value = 'manual' }
}
function download(file, text) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  link.download = file
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}
watch(mode, () => { sourceError.value = ''; publishable.value = ''; pin.value = '' })
watch(draft, () => { copied.value = '' })
</script>

<template>
  <div class="studio-shell">
    <header>
      <a href="/" class="logo"><img src="/mark.svg" alt="KizunaSearch" width="31" height="31"><span aria-hidden="true">KizunaSearch</span></a>
      <ChevronRight :size="15"/><b>Studio</b><small>{{ version }}</small>
      <nav aria-label="Studio"><a href="/guide">Setup guide</a><a href="/reference/cli">CLI</a></nav>
      <template v-if="ready"><slot /><ks-appearance /></template>
    </header>
    <main v-if="!active" class="connect">
      <div class="intro">
        <span class="badge"><Database :size="16"/> Supabase project</span>
        <h1>Choose what people can search.</h1>
        <p>Connect your project, select a table and check the columns you want to index. Studio prepares a migration for you to review in Supabase.</p>
        <ol><li>Read your schema</li><li>Choose the columns to search</li><li>Review the SQL and run a search</li></ol>
        <button v-if="ready" class="subtle" :disabled="busy" @click="sample"><Box :size="16"/>Explore a sample project <ArrowRight :size="15"/></button>
      </div>
      <div v-if="!ready" class="studio-fallback">
        <h2>Connect to Supabase</h2>
        <p>Studio uses JavaScript to read your schema and prepare the SQL in this tab.</p>
        <p>You can also run <code>npx kizunasearch</code> in a terminal and choose <strong>SQL Editor</strong>. The CLI lets you select the same tables and columns.</p>
        <a href="/setup/cli">Follow the terminal guide <ArrowRight :size="15" /></a>
        <footer class="privacy"><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></footer>
      </div>
      <form v-else @submit.prevent="connect">
        <h2>Connect to Supabase</h2>
        <div class="tabs">
          <button v-if="terminal" type="button" :disabled="busy" :aria-pressed="mode==='terminal'" @click="mode='terminal'">Terminal</button>
          <button v-if="managed" type="button" :disabled="busy" :aria-pressed="mode==='managed'" @click="mode='managed'">Account</button>
          <button type="button" :disabled="busy" :aria-pressed="mode==='api'" @click="mode='api'">Project URL</button>
          <button type="button" :disabled="busy" :aria-pressed="mode==='sql'" @click="mode='sql'">SQL Editor</button>
        </div>
        <template v-if="mode==='terminal'">
          <template v-if="paired">
            <b>{{ paired.target }}</b>
            <p>{{ paired.writable ? 'You can review and confirm changes in this session.' : 'You can read the schema and save a plan.' }}</p>
            <button type="button" class="subtle" :disabled="busy" @click="endSession">End terminal session</button>
          </template>
          <template v-else>
            <label>One-time code<input v-model="pin" :disabled="busy" type="password" required autocomplete="one-time-code" spellcheck="false" autocapitalize="off"></label>
            <p>Enter the code from the terminal where you started Studio. It expires in five minutes. Your database credentials stay in the terminal.</p>
          </template>
        </template>
        <template v-else-if="mode==='managed'">
          <template v-if="projects.length">
            <label>Supabase project <select v-model="project" required><option disabled value="">Choose a project</option><option v-for="p in projects" :key="p.ref" :value="p.ref">{{ p.name }} · {{ p.ref }}</option></select></label>
            <button type="button" class="subtle" @click="signOut">Disconnect account</button>
          </template>
          <button v-else type="button" class="primary" @click="$refs.login.submit()">Connect with Supabase</button>
        </template>
        <template v-else-if="mode==='api'">
          <label>Project URL<input v-model.trim="url" type="url" placeholder="https://your-project-ref.supabase.co" required autocomplete="off" :disabled="busy"></label>
          <label>Publishable key<input v-model="publishable" type="password" placeholder="sb_publishable_…" required autocomplete="off" :disabled="busy"></label>
          <p>Copy both from the Connect dialog in Supabase. Your browser sends the key directly to the project to read its public Data API schema.</p>
          <p>If a table is missing or your API hides its schema, use SQL Editor. Keep your current permissions.</p>
        </template>
        <SchemaImport v-else v-model="schemaJSON" :query="catalogSQL" :result="imported" />
        <p v-if="sourceError" role="alert">{{ sourceError }}</p>
        <button v-if="mode!=='managed' || projects.length" type="submit" class="primary" :disabled="busy || (mode === 'sql' && !imported.tables.length)">{{ busy ? 'Reading schema…' : mode==='terminal' && !paired ? 'Pair and load tables' : 'Load tables' }} <ArrowRight :size="16"/></button>
        <footer class="privacy"><Lock :size="14"/>Studio keeps your schema in this tab. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy</a> · <a href="/terms" target="_blank" rel="noopener noreferrer">Terms</a></footer>
      </form>
      <form v-if="managed" ref="login" hidden action="/connect/login" method="post" style="display:none"></form>
    </main>
    <main v-else class="workspace">
      <aside>
        <div class="source"><Database :size="16"/><strong>{{ source }}</strong></div>
        <small v-if="connectedTarget">{{ paired.writable ? 'Confirm each change' : 'Read only' }}</small>
        <button class="subtle" :disabled="locked" @click="disconnect"><ArrowLeft :size="14"/>Change project</button>
        <div class="schema">public <small>{{ tables.length }} {{ tables.length === 1 ? 'table' : 'tables' }}</small></div>
        <label class="filter"><Search :size="15"/><input v-model="filter" aria-label="Filter tables" placeholder="Filter tables"></label>
        <div class="table-list" tabindex="0" role="region" aria-label="Available tables">
          <button v-for="t in visible" :key="t.name" :disabled="locked" :aria-pressed="selected===t.name" @click="choose(t)"><Table2 :size="15"/>{{ t.name }}</button>
          <p v-if="!visible.length">No matching tables</p>
        </div>
      </aside>
      <section ref="pane" @scroll="tip=null" aria-label="Search configuration" tabindex="0">
        <div class="breadcrumb">public <ChevronRight :size="15"/> {{ active.name }} <ChevronRight :size="15"/> {{ review ? 'Review' : active.installed ? 'Existing search' : 'New index' }}</div>
        <template v-if="!review">
          <h1>Configure search</h1>
          <div v-if="active.installed" class="step">
            <b>Installed · {{ active.installed.search.join(', ') }}</b>
            <select v-model="action" aria-label="Operation"><option value="edit">Edit search</option><option value="delete">Remove search</option></select>
          </div>
          <p v-if="action==='delete'" class="notice">This migration removes the search functions and their indexes. It keeps the table, rows and access policies.</p>
          <template v-else>
          <p><b>Search</b> picks the values a query can match. <b>In results</b> picks what your app receives. You can search a product name and show its price without indexing the price. <a href="/reference/types" target="_blank" rel="noopener">How each type matches</a></p>
          <div class="table-head">
            <label><KeyRound :size="15"/>Primary key
              <select v-model="key"><option disabled value="">Choose a column</option><option v-for="c in active.columns" :key="c.name">{{ c.name }}</option></select>
            </label>
            <span><ShieldCheck :size="15"/>{{ active.rls === null ? 'RLS checked on install' : active.rls ? 'RLS enabled' : 'RLS disabled' }}</span>
          </div>
          <div class="gridbox" role="region" aria-label="Columns and search settings" tabindex="0" @scroll="tip=null"><table>
            <thead><tr><th v-for="[name, body] in help" :key="name" scope="col">
              <ColumnTip v-model="tip" :text="body">{{ name }}</ColumnTip>
            </th></tr></thead>
            <tbody><tr v-for="column in active.columns" :key="column.name">
              <td>{{ column.name }}</td>
              <template v-if="fieldType(column.type)">
                <td>{{ column.type }}</td>
                <td>
                  <ColumnTip v-if="fieldType(column.type).type === 'numeric'" v-model="tip"
                    text="PostgreSQL uses a B-tree for exact matches and ranges. Search returns indexed decimals as strings so your app keeps every digit.">Exact decimal</ColumnTip>
                  <template v-else>{{ fieldType(column.type).label }}</template>
                </td>
              </template>
              <template v-else>
                <td><ColumnTip v-model="tip" accent :text="columnHelp(column.type)"
                  :label="column.type + ' for ' + column.name">{{ column.type }}</ColumnTip></td>
                <td><ColumnTip v-model="tip" accent :text="columnHelp(column.type)"
                  :label="'Display only for ' + column.name">Display only</ColumnTip></td>
              </template>
              <td><input type="checkbox" :aria-label="'Search '+column.name" v-model="search" :value="column.name" :disabled="!fieldType(column.type)"></td>
              <td><input v-if="column.name===key" type="checkbox" :aria-label="'Include in results '+column.name" checked disabled>
                <input v-else v-model="fields" :aria-label="'Include in results '+column.name" type="checkbox" :value="column.name"></td>
            </tr></tbody>
          </table></div>
          <p v-if="search.some(n => n!==key && !fields.includes(n))" class="notice">A match can reveal a value even when you leave it out of the results. Only index columns the caller may read.</p>
          <details v-if="search.length > 1 || Object.values(selectedWeights).some(w => w !== 1)" class="access" :key="'ranking-'+active.name">
            <summary>Field weights <small>{{ Object.values(selectedWeights).every(w => w === 1) ? 'Default ranking' : 'Custom ranking' }}</small></summary>
            <p>Give important fields more weight. A title with weight 5 outranks a description with weight 1. <a href="/search/ranking#give-one-column-more-weight">How ranking works</a></p>
            <div class="weights">
              <label v-for="name in search" :key="name">{{ name }}
                <input type="number" min="1" max="100" step="1" :aria-label="'Weight for '+name" :value="selectedWeights[name]"
                  @input="weights[name]=$event.target.valueAsNumber">
              </label>
            </div>
            <button class="subtle" @click="weights={}">Reset weights</button>
          </details>
          <details class="access" :key="'tuning-'+active.name">
            <summary>Search settings <small>{{ tuningLabel }}</small></summary>
            <p>Choose how this table matches words. Leave this off to keep the indexed search. <a href="/search/matching#customize-a-table">How to customize a table</a></p>
            <label class="tuning-enable"><input type="checkbox" :checked="tuning !== undefined" @change="toggleTuning($event.target.checked)">Customize matching</label>
            <p v-if="tuning !== undefined" class="notice">Custom matching requires fuzzystrmatch and can scan visible text. Measure latency on your table before using it in production.</p>
            <div v-if="tuning !== undefined" class="tuning-settings">
              <div v-for="spec in tuningSpecs" :key="spec.key" class="tuning-option">
                <label v-if="spec.kind === 'boolean'" class="tuning-check">
                  <input :id="'tuning-' + spec.key" type="checkbox" :aria-describedby="'tuning-help-' + spec.key" :checked="shownTuning(spec)" @change="setTuning(spec, $event)">
                  {{ spec.label }}
                </label>
                <template v-else>
                  <label :for="'tuning-' + spec.key">{{ spec.label }}</label>
                  <select v-if="spec.kind === 'select'" :id="'tuning-' + spec.key" :aria-describedby="'tuning-help-' + spec.key" :value="shownTuning(spec)" @change="setTuning(spec, $event)">
                    <option v-for="[value, label] in spec.options" :key="value" :value="value">{{ label }}</option>
                  </select>
                  <input v-else :id="'tuning-' + spec.key" type="number" :min="spec.min" :max="spec.max" step="1" inputmode="numeric" :aria-describedby="'tuning-help-' + spec.key" :value="shownTuning(spec)" @change="setTuning(spec, $event)">
                </template>
                <p class="tuning-help" :id="'tuning-help-' + spec.key">{{ spec.help }}</p>
              </div>
              <fieldset v-if="wordFields.length" class="tuning-fields">
                <legend>Field overrides</legend>
                <p class="tuning-help">Set prefix and typos on a searched text field. Inherit uses the table setting.</p>
                <div v-for="name in wordFields" :key="name" class="tuning-field">
                  <span class="tuning-field-name">{{ name }}</span>
                  <label>Prefix
                    <select :aria-label="'Prefix for ' + name" :value="fieldShown(name, 'prefix')" @change="setField(name, 'prefix', $event.target.value)">
                      <option value="">Inherit</option>
                      <option value="true">Every word</option>
                      <option value="false">Whole words</option>
                      <option value="last">Last word</option>
                    </select>
                  </label>
                  <label>Typos
                    <select :aria-label="'Max typos for ' + name" :value="fieldShown(name, 'max_typos')" @change="setField(name, 'max_typos', $event.target.value)">
                      <option value="">Inherit</option>
                      <option value="0">0</option>
                      <option value="1">1</option>
                      <option value="2">2</option>
                    </select>
                  </label>
                </div>
              </fieldset>
              <button type="button" class="subtle" @click="clearTuning">Reset tuning</button>
            </div>
          </details>
          <details class="access" :key="'features-'+active.name">
            <summary>Partial words, location, vectors and filters</summary>
            <label><input type="checkbox" v-model="fragments">Match partial words on short labels</label>
            <p v-if="fragments">Partial matches can scan rows. Measure latency on your table before enabling this in production.</p>
            <label>Location column <select v-model="geo"><option value="">Off</option><option v-for="c in active.columns.filter(c=>/geography/i.test(c.type))" :key="c.name">{{ c.name }}</option></select></label>
            <label>Embedding column <select v-model="vector"><option value="">Off</option><option v-for="c in active.columns.filter(c=>/^(extensions[.])?vector(\(|$)/i.test(c.type))" :key="c.name">{{ c.name }}</option></select></label>
            <label><input type="checkbox" v-model="proximity">Word proximity</label>
            <label><input type="checkbox" v-model="filters">Exact filters</label>
            <p>Use a PostGIS geography point or an existing vector column. <a href="/search/geo">Location and proximity</a> · <a href="/search/hybrid">Vector search</a></p>
          </details>
          <details v-if="flags.length || conditionLabel" :key="'conditions-'+active.name" class="access">
            <summary>Fixed row conditions <span>{{ conditionLabel || 'All rows the caller can read' }}</span></summary>
            <p>For example, require <code>published</code> to be true to keep drafts out of every search. <a href="/setup/permissions#keep-drafts-out-of-search">How conditions work</a></p>
            <div class="weights">
              <label v-for="column in flags" :key="column.name">{{ column.name }}
                <select v-model="conditions[column.name]" :aria-label="'Required value for '+column.name">
                  <option :value="undefined">Any value</option><option :value="true">True</option><option :value="false">False</option>
                </select>
              </label>
            </div>
            <button v-if="conditionLabel" class="subtle" @click="conditions={}">Clear conditions</button>
          </details>
          <p class="access-note">Search uses your table’s existing read permissions and row policies. <a href="/setup/permissions" target="_blank" rel="noopener">How access works</a></p>
          <details class="access" :key="active.name">
            <summary>Advanced · Function access <span>{{ roles.length === 2 ? 'Signed-in users and visitors' : roles.includes('anon') ? 'Visitors only' : roles.length ? 'Signed-in users only' : 'Choose a role' }}</span></summary>
            <p>These roles can run the search function. Each caller still needs permission to read the matching rows.</p>
            <div class="roles">
              <label><input type="checkbox" v-model="roles" value="authenticated">Signed-in users</label>
              <label><input type="checkbox" v-model="roles" value="anon">Visitors without a session</label>
            </div>
          </details>
          </template>
          <div class="actions"><span v-if="action==='delete' && !draft.error">Remove the search functions and their indexes</span>
            <span v-else>{{ draft.error || search.length + (search.length === 1 ? ' search column' : ' search columns') }}</span>
            <button class="primary" :disabled="!draft.sql" @click="review=true">Review SQL <ArrowRight :size="16"/></button>
          </div>
        </template>
        <template v-else>
          <h1>Review your migration</h1>
          <p>{{ source }} · public.{{ active.name }} · {{ search.length }} {{ search.length === 1 ? 'index' : 'indexes' }} · {{ roles.join(', ') }}</p>
          <p v-if="conditionLabel && action!=='delete'">Only rows where {{ conditionLabel }}</p>
          <p v-if="draft.config?.weights && action!=='delete'">Field weights · {{ Object.entries(selectedWeights).map(([field, weight]) => field + ' × ' + weight).join(', ') }}</p>
          <p style="overflow-wrap:anywhere" v-if="reviewedTuningText && action!=='delete'">Search settings · {{ reviewedTuningText }}</p>
          <p class="notice">Check the project, read policies and returned data. Building an index can block writes. Run this once in a staging project before production.</p>
          <div class="actions">
            <button :disabled="locked" @click="review=false"><ArrowLeft :size="15"/>Edit fields</button>
            <button v-if="action!=='delete'" @click="download('kizunasearch.json',JSON.stringify(draft.config, null, 2))">Save config</button>
            <button @click="download(draft.rpc+'.sql',draft.sql)"><Download :size="15"/>Download SQL</button>
            <button class="primary" @click="copy(draft.sql,'sql')"><Copy :size="15"/>{{ copied==='sql'?'Copied':'Copy SQL' }}</button>
          </div>
          <pre>{{ draft.sql }}</pre>
          <p v-if="source==='Sample project'">You are reviewing a sample. Connect your own project to generate a migration for your actual columns.</p>
          <PairedReview v-else-if="connectedTarget" :key="active.name" :project="paired" :before="active" :draft="draft"
            :reload-error="reloadError" @download="download" @reload="refreshTable" @lock="locked=$event" />
          <p v-else>In your <a :href="editor" target="_blank" rel="noopener noreferrer">Supabase SQL Editor</a>, confirm the project and run the reviewed SQL. Studio has made no database changes.</p>
          <template v-if="action!=='delete'">
          <RefreshPanel v-if="draft.config.vector" :config="draft.config" @download="download" />
          <h2><SquareTerminal :size="18"/> Try the function</h2>
          <p>Replace the sample query with a value from a row your app user can read. For JavaScript, <a href="/sdk/javascript">install the client</a>. See <a href="/reference/types">field types and query formats</a>.</p>
          <FrameworkTabs :items="draft.snippets" studio />
          <a href="/setup/permissions">Verify access</a>
          </template>
        </template>
        <p v-if="copied==='manual'" role="alert">Select the text in the code block to copy it manually.</p>
      </section>
    </main>
  </div>
</template>
<style scoped src="./studio.css"></style>
<style scoped>
.access .tuning-enable,
.access .tuning-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
  font-weight: 690;
}
.tuning-settings {
  display: grid;
  gap: 14px;
  margin: 4px 0 12px;
  min-width: 0;
}
.tuning-option { display: grid; gap: 6px; min-width: 0; }
.access .tuning-option > label,
.access .tuning-field label {
  display: grid;
  margin: 0;
  gap: 6px;
  min-width: 0;
  justify-content: stretch;
  font-weight: 690;
}
.tuning-settings select,
.tuning-settings input[type="number"] {
  width: 100%;
  max-width: 28rem;
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid var(--ks-field);
  border-radius: 7px;
  color: var(--ink);
  background: var(--ks-panel);
  font: inherit;
  font-weight: 500;
}
.tuning-help { margin: 0; font-size: 13px; font-weight: 500; line-height: 1.45; }
.tuning-fields { border: 0; margin: 0; padding: 0; min-width: 0; }
.tuning-fields legend { font-weight: 760; margin-bottom: 8px; }
.tuning-field {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px 12px;
  align-items: center;
  margin-top: 12px;
}
.tuning-field-name { font-weight: 690; overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .tuning-field { grid-template-columns: minmax(0, 1fr); }
  .tuning-settings select,
  .tuning-settings input[type="number"] { font-size: 16px; max-width: none; }
}
</style>
