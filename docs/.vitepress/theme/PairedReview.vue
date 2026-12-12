<script setup>
import { onMounted, ref } from 'vue'
import { Download, ShieldCheck } from '@lucide/vue'
import { pairedCall } from './paired.mjs'

const props = defineProps({
  project: { type: Object, required: true },
  before: { type: Object, required: true },
  draft: { type: Object, required: true },
  reloadError: String,
})
const emit = defineEmits(['download', 'reload', 'lock'])
const plan = ref(null)
const receipt = ref(null)
const confirmation = ref('')
const error = ref(null)
const applying = ref(false)

onMounted(async () => {
  try {
    const { config, operation, sql } = props.draft
    const saved = await pairedCall('review', { before: props.before, config, operation })
    if (saved.target !== props.project.target || saved.sql !== sql || saved.operation !== operation) {
      throw Error('The terminal and Studio prepared different migrations. Reload the schema and review the SQL again.')
    }
    plan.value = saved
  } catch (e) {
    error.value = e
  }
})

async function apply() {
  if (!props.project.writable || applying.value || receipt.value || error.value ||
      confirmation.value !== plan.value?.target) return
  applying.value = true
  emit('lock', true)
  try {
    receipt.value = await pairedCall('apply', { confirm: confirmation.value, sha256: plan.value.sha256 })
  } catch (e) {
    error.value = e
  } finally {
    applying.value = false
    emit('lock', false)
    confirmation.value = ''
  }
}
</script>

<template>
  <div class="approval">
    <div v-if="error" role="alert">
      <strong>{{ error.message }}</strong>
      <ul v-if="error.changes"><li v-for="change in error.changes" :key="change">{{ change }}</li></ul>
      <p v-if="error.operationId">Operation <code>{{ error.operationId }}</code></p>
      <button @click="emit('reload')">Reload schema and reset this table</button>
    </div>
    <div v-else-if="receipt" role="status">
      <strong><ShieldCheck :size="18"/>{{ receipt.alreadyApplied ? 'Previously applied' : 'Applied and verified' }} on {{ receipt.target }}</strong>
      <p>Operation <code>{{ receipt.operationId }}</code></p>
      <button @click="emit('reload')">Reload table</button>
    </div>
    <template v-else-if="plan">
      <div class="summary">
        <strong><ShieldCheck :size="18"/>Schema checked against {{ plan.target }}</strong>
        <button @click="emit('download', 'changes.json', JSON.stringify(plan, null, 2) + '\n')">
          <Download :size="15"/>Save reviewed plan
        </button>
      </div>
      <p>Plan SHA-256 <code>{{ plan.sha256 }}</code></p>
      <form v-if="project.writable" @submit.prevent="apply">
        <p v-if="plan.operation === 'delete'">This removes the search functions and indexes from <b>{{ before.name }}</b>. The table and its rows stay in place.</p>
        <label>To confirm, type <code>{{ plan.target }}</code>
          <input v-model="confirmation" :disabled="applying" required autocomplete="off" autocapitalize="off" spellcheck="false">
        </label>
        <button class="submit" :disabled="applying || confirmation !== plan.target">
          {{ applying ? 'Verifying change…' : plan.operation === 'delete' ? 'Remove search' : 'Apply migration' }}
        </button>
      </form>
      <p v-else>Read-only session. Save the plan for <a href="/agents/approved-change">CLI approval</a> or run the reviewed SQL in your project.</p>
    </template>
    <p v-else role="status">Checking your table against the current schema…</p>
    <p v-if="reloadError" role="alert">{{ reloadError }}</p>
  </div>
</template>

<style scoped>
.approval{margin:18px 0;padding:20px;border-radius:12px;border:1px solid var(--line);background:var(--ks-subtle);overflow-wrap:anywhere}
.summary,form,strong,button{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.summary,form{justify-content:space-between}
input,button{padding:9px 13px;background:var(--ks-panel);border:1px solid var(--ks-field);border-radius:7px;max-width:100%}
input{display:block;width:100%;margin-top:5px;font:14px Geist,monospace}
button{color:var(--ink);font-weight:690;cursor:pointer}
button:hover{border-color:var(--action)}
button:disabled{opacity:.55;cursor:default}
.submit{color:white;background:var(--ks-button);align-self:flex-end}
p{margin:10px 0;color:var(--muted)}
code{color:var(--ink);font:13px Geist,monospace}
a,[role=alert]{color:var(--action)}
a{text-decoration:underline}
ul{list-style:disc;padding:10px 20px}
</style>
