<script setup>
import { wordColumn } from '../../generated/lifecycle.mjs'
import SchemaImport from './SchemaImport.vue'
import { readSchema } from './schema-input.mjs'
import ColumnTip from './ColumnTip.vue'
import { columnHelp } from './column-help.mjs'
import PairedReview from './PairedReview.vue'
import { pairedCall } from './paired.mjs'
import RefreshPanel from './RefreshPanel.vue'
import FrameworkTabs from './FrameworkTabs.vue'
import { computed, nextTick, ref, watch, onMounted } from 'vue'
import { ArrowRight, ArrowLeft, Copy, Database, Table2, KeyRound, CircleAlert, ShieldCheck, Download, Lock, Search, Check, Box, ChevronRight, SquareTerminal } from '@lucide/vue'
import { catalogSQL, inspect, fieldType, isGeography, isVector, plan, fromCatalog, projectURL } from '../../generated/planner.mjs'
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
const showWeights = ref(false)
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
const customWeights = computed(() => Object.values(selectedWeights.value).some(weight => weight !== 1))
function validWeight(value) {
  return Number.isInteger(value) && value >= 1 && value <= 100
}
const customMatching = ref(false)
const textTypes = computed(() => {
  const types = new Map()
  for (const column of active.value?.columns ?? []) {
    if (!search.value.includes(column.name)) continue
    const type = fieldType(column.type)?.type
    if (wordColumn(type)) types.set(column.name, type)
  }
  return types
})
const tuning = computed(() => {
  if (!customMatching.value) return undefined
  const installed = active.value?.installed?.tuning ?? {}
  if (!installed.fields) return installed
  const fields = Object.fromEntries(Object.entries(installed.fields).filter(([name]) => textTypes.value.has(name)))
  return { ...installed, fields }
})
const matchingChange = computed(() => {
  const installed = active.value?.installed?.tuning
  if (!installed || action.value === 'delete') return ''
  if (!customMatching.value) return 'Switching to indexed search removes the installed matching defaults. Remove options.tuning from your app before applying this change.'
  const removed = Object.keys(installed.fields ?? {}).filter(name => !textTypes.value.has(name))
  return removed.length ? 'Removing these columns from Search also removes their matching rules (' + removed.join(', ') + ').' : ''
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
const extraFeatures = computed(() => [fragments.value, geo.value, vector.value, proximity.value, filters.value].filter(Boolean).length)
const missingColumns = computed(() => {
  const available = new Set(active.value?.columns.map(column => column.name))
  return [...new Set([...search.value, ...fields.value])].filter(name => !available.has(name))
})

async function omitMissingColumns() {
  const missing = new Set(missingColumns.value)
  search.value = search.value.filter(name => !missing.has(name))
  fields.value = fields.value.filter(name => !missing.has(name))
  await nextTick()
  await focusSetting('search-columns')
}

async function focusSetting(id) {
  if (id.startsWith('weight-') && !showWeights.value) {
    showWeights.value = true
    await nextTick()
  }
  const control = document.getElementById(id)
  if (!control) return
  const panel = control.closest('details')
  if (panel) panel.open = true
  control.focus({ preventScroll: true })
  control.scrollIntoView({ block: 'center' })
}

function configurationIssues(table) {
  const issues = []
  const add = (text, target) => issues.push({ text, target })
  if (table.rls === false) {
    add('Row-level security (RLS) is off for public.' + table.name + '. Review the read policies with the project owner, enable RLS in Supabase and reload the schema.')
  }
  if (!/^[a-z][a-z0-9_]{0,37}$/.test(table.name)) {
    add('Studio cannot use “' + table.name + '”. Choose a table whose name starts with a lowercase letter and uses up to 38 lowercase letters, digits or underscores.')
  }
  if (!key.value) add('Select the table’s primary key.', 'primary-key')
  else if (table.key && key.value !== table.key) add('The schema lists ' + table.key + ' as the primary key. Check your selection.', 'primary-key')
  else if (!table.columns.some(c => c.name === key.value)) add('The selected key is missing from the schema.', 'primary-key')
  if (missingColumns.value.length) add('The schema is missing ' + missingColumns.value.join(', ') + '. Check the export or update the draft.', 'omit-missing')
  if (geo.value && !table.columns.some(c => c.name === geo.value && isGeography(c.type))) {
    add('Choose a geography point for location search or turn it off.', 'geo')
  }
  if (vector.value && !table.columns.some(c => c.name === vector.value && isVector(c.type))) {
    add('Choose a vector column with 1 to 2,000 dimensions or turn off embeddings.', 'vector')
  }
  if (!search.value.length) add('Select at least one column under Search.', 'search-columns')
  const columns = new Set([...search.value, ...fields.value])
  if (columns.size > 16) add('Search and In results cover ' + columns.size + ' distinct columns. The limit is 16. Review the field list before continuing.', 'search-columns')
  const invalid = [...new Set([...columns, key.value, geo.value, vector.value, ...Object.keys(fixed.value)])]
    .filter(name => name && !/^[a-z][a-z0-9_]{0,47}$/.test(name))
  if (invalid.length) add('Check the selected columns (' + invalid.join(', ') + '). Names must start with a lowercase letter and use up to 48 lowercase letters, digits or underscores.', 'search-columns')
  for (const [name, weight] of Object.entries(selectedWeights.value)) {
    if (!validWeight(weight)) add('Set the weight for ' + name + ' to a whole number from 1 to 100.', 'weight-' + name)
  }
  if (customMatching.value && !textTypes.value.size) add('Select a text, varchar or text[] column under Search or turn off custom matching.', 'customize-matching')
  if ((fragments.value || proximity.value) && ![...textTypes.value.values()].some(type => type !== 'text[]')) {
    add('Select a text or varchar column under Search to use partial words or word proximity.', 'search-columns')
  }
  if (Object.keys(fixed.value).some(name => !flags.value.some(c => c.name === name))) {
    add('A fixed filter uses a column that no longer exists. Clear the fixed filters and select an existing column.', 'clear-conditions')
  }
  if (!roles.value.length) add('Choose at least one role under Function access.', 'role-authenticated')
  return issues
}
const draft = computed(() => {
  if (!active.value) return {}
  if (action.value === 'delete') {
    try { return plan(active.value.installed, 'delete') }
    catch (e) { return { issues: [{ text: e.message }] } }
  }
  const issues = configurationIssues(active.value)
  if (issues.length) return { issues }
  try {
    const types = Object.fromEntries(active.value.columns.map(c => [c.name, c.type]))
    return plan({ table: active.value.name, key: key.value, search: search.value, weights: selectedWeights.value, where: fixed.value, types, return: fields.value, roles: roles.value,
      geo: geo.value || undefined, vector: vector.value || undefined, filters: filters.value, fragments: fragments.value, proximity: proximity.value,
      tuning: tuning.value },
      action.value, active.value.installed)
  } catch (e) { return { issues: [{ text: e.message }] } }
})
const hiddenMatches = computed(() => action.value === 'edit' && draft.value.diff
  ? draft.value.diff.returnRemoved.filter(field => draft.value.config.search.includes(field))
  : [])
const fieldChanges = computed(() => {
  const { diff } = draft.value
  if (!diff) return []
  return [
    { label: 'Added to Search', fields: diff.indexed },
    { label: 'Removed from Search', fields: diff.unindexed, removed: true },
    { label: 'Added to results', fields: diff.returnAdded },
    { label: 'Removed from results', fields: diff.returnRemoved, removed: true },
  ].filter(row => row.fields.length)
})
const drafts = new Map()
function choose(t) {
  if (locked.value) return
  reloadError.value = ''
  if (selected.value) {
    drafts.set(selected.value, {
      key:key.value, search:[...search.value], weights:selectedWeights.value, where:fixed.value, return:[...fields.value], roles:[...roles.value],
      geo:geo.value, vector:vector.value, filters:filters.value, fragments:fragments.value, proximity:proximity.value,
      tuning: tuning.value, showWeights: showWeights.value
    })
  }
  selected.value = t.name
  const config = drafts.get(t.name) ?? t.installed
  key.value = config?.key ?? t.key
  action.value = t.installed ? 'edit' : 'setup'
  fields.value = [...(config?.return ?? [])]
  search.value = [...(config?.search ?? [])]
  weights.value = { ...config?.weights }
  showWeights.value = config?.showWeights ?? customWeights.value
  customMatching.value = config?.tuning !== undefined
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
              <select id="primary-key" v-model="key"><option disabled value="">Choose a column</option><option v-for="c in active.columns" :key="c.name">{{ c.name }}</option></select>
            </label>
            <span :class="{ 'rls-off': active.rls === false }"><CircleAlert v-if="active.rls === false" :size="15"/><ShieldCheck v-else :size="15"/>{{ active.rls === null ? 'RLS checked on install' : active.rls ? 'RLS enabled' : 'RLS disabled' }}</span>
          </div>
          <div id="search-columns" class="gridbox" role="region" aria-label="Columns and search settings" tabindex="0" @scroll="tip=null"><table>
            <thead><tr><th v-for="[name, body] in help" :key="name" scope="col">
              <ColumnTip v-model="tip" :text="body">{{ name }}</ColumnTip>
            </th>
            <th v-if="showWeights" scope="col">
              <ColumnTip v-model="tip" text="Give a search column a weight from 1 to 100. Higher weights rank equally close matches first.">Weight</ColumnTip>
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
              <td><input type="checkbox" :aria-label="'Search '+column.name" v-model="search" :value="column.name" :disabled="!fieldType(column.type) && !search.includes(column.name)"></td>
              <td><input v-if="column.name===key" type="checkbox" :aria-label="'Include in results '+column.name" checked disabled>
                <input v-else v-model="fields" :aria-label="'Include in results '+column.name" type="checkbox" :value="column.name"></td>
              <td v-if="showWeights" class="weight-cell">
                <input v-if="search.includes(column.name)" :id="'weight-'+column.name" type="number" min="1" max="100" step="1"
                  :aria-label="'Weight for '+column.name" :value="selectedWeights[column.name]"
                  :aria-invalid="!validWeight(selectedWeights[column.name])"
                  @input="weights={ ...weights, [column.name]: $event.target.valueAsNumber }">
                <span v-else aria-hidden="true">—</span>
              </td>
            </tr></tbody>
          </table></div>
          <div v-if="missingColumns.length" class="notice">
            The installed search uses columns missing from this schema ({{ missingColumns.join(', ') }}).
            Check the export before removing them from this draft.
            <button id="omit-missing" type="button" class="subtle" @click="omitMissingColumns">Remove missing columns from draft</button>
          </div>
          <p v-if="search.some(n => n!==key && !fields.includes(n))" class="notice">A match can reveal a value even when you leave it out of the results. Only index columns the caller may read.</p>
          <h2>Search configuration</h2>
          <p class="settings-intro">Choose what the SQL function supports. Your app can then <a href="/search/matching#override-one-request">set matching rules per request</a>.</p>
          <div class="settings">
            <details class="access" :key="'ranking-'+active.name">
              <summary><ChevronRight :size="18" aria-hidden="true"/>Field weights <span>{{ customWeights ? 'Custom ranking' : 'Default ranking' }}</span></summary>
              <div class="settings-body">
                <label class="setting-toggle"><input type="checkbox" v-model="showWeights" aria-controls="search-columns" aria-describedby="weights-help">Show Weight column</label>
                <p id="weights-help">In the table above, enter a weight from 1 to 100 for each column you select under <b>Search</b>. For equally close matches, a title with weight 5 ranks above a description with weight 1. <a href="/search/ranking#give-one-column-more-weight">How ranking works</a></p>
                <p v-if="customWeights && !showWeights">Your weights still apply while the column is hidden.</p>
                <div class="weight-actions">
                  <button v-if="showWeights && search.length" type="button" class="subtle" @click="focusSetting('weight-'+search[0])">Edit weights in table</button>
                  <button type="button" class="subtle" @click="weights={}">Reset weights</button>
                </div>
              </div>
            </details>
            <details class="access" :key="'matching-'+active.name">
              <summary><ChevronRight :size="18" aria-hidden="true"/>Matching mode <span>{{ customMatching ? 'Custom matching' : 'Indexed search' }}</span></summary>
              <div class="settings-body">
                <label class="setting-toggle"><input id="customize-matching" type="checkbox" v-model="customMatching" aria-describedby="matching-help">Enable custom matching</label>
                <p id="matching-help">Leave this off for indexed search. Turn it on to install a function that accepts matching rules from your app. For example, a command palette can find “es” inside Wireless. <a href="/search/matching#override-one-request">See SDK and RPC examples</a>.</p>
                <p v-if="customMatching">Custom matching requires <code>fuzzystrmatch</code> and can scan visible text. <a href="/search/matching#customize-a-table">Check the requirements</a> before you install it.</p>
              </div>
            </details>
            <details class="access" :key="'features-'+active.name">
              <summary><ChevronRight :size="18" aria-hidden="true"/>Partial words, location, vectors and filters <span>{{ extraFeatures ? extraFeatures + ' enabled' : 'Off' }}</span></summary>
              <div class="settings-body extensions">
                <div class="feature-option">
                  <div><label for="fragments">Match partial words on short labels</label>
                    <p>For example, “wispeker” can find Wireless Speaker. The extra check can scan rows, so measure the response time on your data. <a href="/search/matching#match-partial-words">Partial words</a></p>
                  </div>
                  <input type="checkbox" id="fragments" v-model="fragments">
                </div>
                <div class="feature-option">
                  <div><label for="geo">Location column</label>
                    <p>Choose a PostGIS geography point. Your app can then find cafés within 500 metres of a customer. <a href="/search/geo">Location search</a></p>
                  </div>
                  <select id="geo" v-model="geo"><option value="">Off</option><option v-for="c in active.columns.filter(c=>isGeography(c.type))" :key="c.name">{{ c.name }}</option></select>
                </div>
                <div class="feature-option">
                  <div><label for="vector">Embedding column</label>
                    <p>Choose a vector column so a search for “quiet workspace” can find “peaceful study room”. Your app supplies the query embedding. <a href="/search/hybrid">Vector search</a></p>
                  </div>
                  <select id="vector" v-model="vector"><option value="">Off</option><option v-for="c in active.columns.filter(c=>isVector(c.type))" :key="c.name">{{ c.name }}</option></select>
                </div>
                <div class="feature-option">
                  <div><label for="proximity">Word proximity</label>
                    <p>Allow one word between “coffee” and “shop” to find “coffee bean shop” in the same column. <a href="/search/proximity">Set the gap</a></p>
                  </div>
                  <input id="proximity" type="checkbox" v-model="proximity">
                </div>
                <div class="feature-option">
                  <div><label for="filters">Request filters</label>
                    <p>Let the app choose a brand or price range for each search. Select the columns to filter under <b>Search</b>. <a href="/search/filters">Filter results</a></p>
                  </div>
                  <input id="filters" type="checkbox" v-model="filters">
                </div>
              </div>
            </details>
            <details v-if="flags.length || conditionLabel" :key="'conditions-'+active.name" class="access">
              <summary><ChevronRight :size="18" aria-hidden="true"/>Fixed filters <span>{{ conditionLabel || 'All rows the caller can read' }}</span></summary>
              <div class="settings-body">
                <p>These filters apply to every search. For example, set <code>published</code> to <b>True</b> to keep drafts out of results and counts. Your app can add more filters per request. <a href="/setup/permissions#apply-a-fixed-filter">How fixed filters work</a></p>
                <div class="conditions">
                  <label v-for="column in flags" :key="column.name">{{ column.name }}
                    <select v-model="conditions[column.name]" :aria-label="'Required value for '+column.name">
                      <option :value="undefined">Any value</option><option :value="true">True</option><option :value="false">False</option>
                    </select>
                  </label>
                </div>
                <button v-if="conditionLabel" id="clear-conditions" class="subtle" @click="conditions={}">Clear fixed filters</button>
              </div>
            </details>
            <details class="access" :key="active.name">
              <summary><ChevronRight :size="18" aria-hidden="true"/>Advanced · Function access <span>{{ roles.length === 2 ? 'Signed-in users and visitors' : roles.includes('anon') ? 'Visitors only' : roles.length ? 'Signed-in users only' : 'Choose a role' }}</span></summary>
              <div class="settings-body">
                <p>Choose who can call the function. For a public catalog, allow visitors and check that your row policies let them read only published products. <a href="/setup/permissions">How access works</a></p>
                <div class="roles">
                  <label><input type="checkbox" id="role-authenticated" v-model="roles" value="authenticated">Signed-in users</label>
                  <label><input type="checkbox" v-model="roles" value="anon">Visitors without a session</label>
                </div>
              </div>
            </details>
          </div>
          </template>
          <p v-if="matchingChange" class="notice">{{ matchingChange }}</p>
          <div class="actions review-actions" :class="{ blocked: draft.issues }">
            <div id="review-status" role="status" aria-atomic="true">
              <template v-if="draft.issues">
                <strong><CircleAlert :size="17" aria-hidden="true"/>Before you can review SQL</strong>
                <ul>
                  <li v-for="issue in draft.issues" :key="issue.text">
                    {{ issue.text }}
                    <button v-if="issue.target" type="button" class="subtle" @click="focusSetting(issue.target)">Go to setting</button>
                  </li>
                </ul>
              </template>
              <template v-else-if="action==='delete'">Remove the search functions and their indexes</template>
              <template v-else>{{ search.length }} {{ search.length === 1 ? 'search column' : 'search columns' }}</template>
            </div>
            <button class="primary" :disabled="!draft.sql" aria-describedby="review-status" @click="review=true">Review SQL <ArrowRight :size="16"/></button>
          </div>
        </template>
        <template v-else>
          <h1>{{ action === 'delete' ? 'Review search removal' : 'Review your migration' }}</h1>
          <p>{{ source }} · public.{{ active.name }} · {{ draft.config.roles.join(', ') }}</p>
          <p v-if="action === 'delete'" class="notice">This removes the installed functions and indexes. The table, rows and row policies stay in place.</p>
          <div v-if="fieldChanges.length" class="field-changes" role="region" aria-labelledby="field-changes-heading">
            <h2 id="field-changes-heading">{{ action === 'setup' ? 'Fields in this search' : 'Field changes' }}</h2>
            <dl>
              <div v-for="change in fieldChanges" :key="change.label" :class="{ removal: change.removed }">
                <dt>{{ change.label }}</dt>
                <dd><code v-for="field in change.fields" :key="field">{{ field }}</code></dd>
              </div>
            </dl>
          </div>
          <p v-else>The search and result field lists have the same members as before.</p>
          <p v-if="hiddenMatches.length" class="notice">
            Values in <code>{{ hiddenMatches.join(', ') }}</code> still match queries. Check which screens need those values in results.
          </p>
          <p v-if="conditionLabel && action!=='delete'">Only rows where {{ conditionLabel }}</p>
          <p v-if="draft.config?.weights && action!=='delete'">Field weights · {{ Object.entries(selectedWeights).map(([field, weight]) => field + ' × ' + weight).join(', ') }}</p>
          <p v-if="draft.config?.tuning && action!=='delete'">This function accepts custom matching rules. {{ active.installed?.tuning ? 'It keeps the installed defaults for the columns still in Search.' : 'Your app can choose the rules for each request.' }}</p>
          <p v-if="matchingChange" class="notice">{{ matchingChange }}</p>
          <p class="notice">Check the project, read policies and returned data. Building an index can block writes. Run this once in a staging project before production.</p>
          <div class="actions">
            <button :disabled="locked" @click="review=false"><ArrowLeft :size="15"/>Edit fields</button>
            <button v-if="action!=='delete'" @click="download('kizunasearch.json',JSON.stringify(draft.config, null, 2))">Save config</button>
            <button @click="download(draft.rpc+'.sql',draft.sql)"><Download :size="15"/>Download SQL</button>
            <button class="primary" @click="copy(draft.sql,'sql')"><Copy :size="15"/>{{ copied==='sql'?'Copied':'Copy SQL' }}</button>
          </div>
          <pre role="region" aria-label="Generated migration SQL" tabindex="0">{{ draft.sql }}</pre>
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
