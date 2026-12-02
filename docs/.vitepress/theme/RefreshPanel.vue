<script setup>
import { computed, ref } from 'vue'
import { Copy, Download, RefreshCcw } from '@lucide/vue'
import { refreshPlan } from '../../generated/refresh.mjs'

const props = defineProps({ config: { type: Object, required: true } })
const emit = defineEmits(['download'])
const actions = {
  setup: 'Start a new generation',
  status: 'Check coverage',
  backfill: 'Export pending jobs',
  retry: 'Retry failed jobs',
  detach: 'Stop automatic invalidation',
}
const fields = props.config.search.filter(c =>
  c !== props.config.key && ['text', 'varchar'].includes(props.config.types[c]))
const flags = props.config.search.filter(c => props.config.types[c] === 'bool')
const operation = ref('setup')
const model = ref('')
const revision = ref('')
const field = ref(fields[0])
const eligible = ref('')
const limit = ref(25)
const copied = ref('')
const preview = computed(() => {
  try {
    return refreshPlan(props.config, {
      operation: operation.value, field: field.value, eligible: eligible.value || undefined,
      model: model.value, revision: revision.value, limit: limit.value,
    })
  } catch (error) {
    return { error: error.message }
  }
})

async function copy() {
  try {
    const text = preview.value.sql
    await navigator.clipboard.writeText(text)
    copied.value = text
  } catch {
    copied.value = 'manual'
  }
}
</script>

<template>
  <details class="refresh">
    <summary><RefreshCcw :size="16" /> Keep {{ config.vector }} up to date</summary>
    <p>
      If your app already maintains vectors, skip this step.
      To manage a new column, review the separate SQL below as the table owner.
      <a href="/search/refresh" target="_blank" rel="noopener">How refresh works</a>
    </p>
    <div class="settings">
      <label>Operation
        <select v-model="operation">
          <option v-for="(title, key) in actions" :key="key" :value="key">{{ title }}</option>
        </select>
      </label>
      <label>Source text
        <select v-model="field">
          <option v-for="name in fields" :key="name">{{ name }}</option>
        </select>
      </label>
      <template v-if="operation === 'setup'">
        <label v-if="flags.length">Include rows when
          <select v-model="eligible">
            <option value="">Text is present</option>
            <option v-for="name in flags" :key="name" :value="name">{{ name }} is true</option>
          </select>
        </label>
        <label>Installed Ollama model
          <input v-model.trim="model" autocomplete="off" placeholder="Name and tag" maxlength="128" />
        </label>
        <label>Model digest
          <input v-model.trim="revision" autocomplete="off" placeholder="64 hex digits" maxlength="64" />
        </label>
      </template>
      <label v-if="operation === 'retry' || operation === 'backfill'">Rows per batch
        <input v-model.number="limit" type="number" min="1" max="100" />
      </label>
    </div>
    <p v-if="operation === 'setup'">The column must be empty. Changes to the source will clear its vector. Run the worker separately to fill missing vectors.</p>
    <p v-else-if="operation === 'detach'" class="warning">This removes the refresh trigger and retry history. Existing vectors stay in the table.</p>
    <p v-else-if="operation !== 'status'">This query exports row text to the operator. Keep the export private.</p>
    <p v-if="preview.error" role="status">{{ preview.error }}</p>
    <template v-else>
      <div class="tools">
        <button @click="copy">
          <Copy :size="15" />{{ copied === preview.sql ? 'Copied' : 'Copy refresh SQL' }}
        </button>
        <button @click="emit('download', 'embeddings-' + operation + '.sql', preview.sql)">
          <Download :size="15" />Download
        </button>
      </div>
      <p v-if="copied === 'manual'" role="alert">Select the SQL below and copy it manually.</p>
      <pre tabindex="0">{{ preview.sql }}</pre>
    </template>
  </details>
</template>

<style scoped>
.refresh { margin: 22px 0; border-block: 1px solid var(--line); padding: 16px 0 }
summary, .tools, button { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; cursor: pointer }
summary { font-weight: 760 }
summary::after { margin-left: auto; content: '+' }
details[open] summary::after { content: '−' }
.settings { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)) }
label { display: grid; font-weight: 680; gap: 6px }
input, select, button { width: 100%; min-width: 0; font: inherit; background: var(--ks-panel); border: 1px solid var(--line); padding: 8px 12px; border-radius: 8px }
button { width: auto; font-weight: 680 }
button:hover { background: var(--soft) }
pre { background:#231b2b; color:white; padding:16px; overflow:auto; max-height:320px; font-size:13px; border-radius:9px }
p { margin: 14px 0; color: var(--muted) }
.warning { color: var(--ks-danger) }
a { color: var(--action) }
</style>
