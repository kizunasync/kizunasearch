<script setup>
import { computed, nextTick, ref } from 'vue'
import { ArrowUpRight, Check, ChevronRight, CircleAlert, CircleCheck, ClipboardPaste, Copy, X } from '@lucide/vue'

const props = defineProps({
  query: { type: String, required: true },
  result: { type: Object, required: true },
})
const text = defineModel({ type: String, required: true })
const copied = ref(false)
const opened = ref(false)
const manualCopy = ref(false)
const pasteHint = ref('')
const input = ref(null)
const sql = ref(null)
const inspection = ref(null)
const ready = computed(() => props.result.tables.length > 0)
const step = computed(() => ready.value ? 4 : opened.value || text.value ? 3 : copied.value ? 2 : 1)
const total = (n, label) => n + ' ' + label + (n === 1 ? '' : 's')

async function copyQuery() {
  try {
    await navigator.clipboard.writeText(props.query)
    manualCopy.value = false
    copied.value = true
  } catch {
    if (!inspection.value) return
    inspection.value.open = true
    manualCopy.value = true
    await nextTick()
    sql.value?.focus()
    sql.value?.select()
  }
}

async function paste() {
  pasteHint.value = ''
  try {
    const value = await navigator.clipboard.readText()
    if (!input.value || text.value) return
    if (/^\s*[[{"]/.test(value)) text.value = value
    else pasteHint.value = 'Copy the tables cell from Supabase Results, then paste it here.'
  } catch {
    pasteHint.value = 'Your browser blocked clipboard access. Paste into the box with ⌘V or Ctrl+V.'
  }
  input.value?.focus()
}

function clear() {
  text.value = ''
  pasteHint.value = ''
  input.value?.focus()
}
</script>

<template>
  <ol aria-label="Import a schema from Supabase">
    <li :class="{ complete: copied || ready }" :aria-current="step === 1 ? 'step' : undefined">
      <span class="number" aria-hidden="true"><Check v-if="copied || ready" :size="15" /><template v-else>1</template></span>
      <div class="line">
        <strong>Copy the schema query</strong>
        <button type="button" class="action" @click="copyQuery">
          <Check v-if="copied" :size="15" /><Copy v-else :size="15" />
          <span aria-live="polite">{{ copied ? 'Copied' : 'Copy SQL' }}</span>
        </button>
      </div>
      <p>The query reads your table structure and leaves the rows untouched.</p>
      <details ref="inspection">
        <summary><ChevronRight :size="14" />Inspect the schema query</summary>
        <p v-if="manualCopy" role="status">Copy the selected query with ⌘C or Ctrl+C.</p>
        <textarea ref="sql" readonly :value="query" aria-label="Read-only schema query" spellcheck="false"
          @copy="copied = true; manualCopy = false" />
      </details>
    </li>
    <li :class="{ complete: ready }" :aria-current="step === 2 ? 'step' : undefined">
      <span class="number" aria-hidden="true"><Check v-if="ready" :size="15" /><template v-else>2</template></span>
      <div class="line">
        <strong>Run it in Supabase</strong>
        <a class="action" href="https://supabase.com/dashboard/project/_/sql/new" target="_blank"
          rel="noopener noreferrer" @click="opened = true">SQL Editor <ArrowUpRight :size="15" /></a>
      </div>
      <p>Choose your project, paste the query and click <b>Run</b>.
        Under <b>Results</b>, copy the cell in the <code>tables</code> column.</p>
    </li>
    <li :class="{ complete: ready }" :aria-current="step === 3 ? 'step' : undefined">
      <span class="number" aria-hidden="true"><Check v-if="ready" :size="15" /><template v-else>3</template></span>
      <div class="line">
        <label for="tables-json">Paste the tables JSON</label>
        <button v-if="text" type="button" class="action" @click="clear"><X :size="15" />Clear</button>
        <button v-else type="button" class="action" @click="paste"><ClipboardPaste :size="15" />Paste</button>
      </div>
      <textarea id="tables-json" ref="input" v-model="text" rows="3" required autocomplete="off" spellcheck="false"
        :aria-invalid="!!result.error" aria-describedby="schema-status" placeholder="Paste the tables array here"
        @input="pasteHint = ''" />
      <div id="schema-status" role="status" aria-live="polite" aria-atomic="true">
        <p v-if="ready" class="success"><CircleCheck :size="15" />Studio found {{ total(result.tables.length, 'table') }}
          and {{ total(result.columns, 'column') }}.</p>
        <p v-else-if="result.error || pasteHint" class="warning"><CircleAlert :size="15" />{{ result.error || pasteHint }}</p>
      </div>
    </li>
  </ol>
</template>

<style scoped>
ol { list-style: none; margin: 0 0 16px; padding: 0; container-type: inline-size; }
li { position: relative; padding-left: 40px; }
li + li { margin-top: 20px; }
li:not(:last-child)::before {
  content: ''; position: absolute; top: 34px; bottom: -16px; left: 13px;
  width: 1px; background: var(--line);
}
.number {
  position: absolute; left: 0; top: 2px; display: grid; place-items: center;
  width: 27px; height: 27px; border-radius: 50%; border: 1px solid var(--line);
  background: var(--ks-soft); color: var(--muted); font: 620 13px Geist, monospace;
}
li[aria-current] .number { background: var(--ks-button, #b52966); border-color: transparent; color: white; }
.complete .number { color: var(--ks-success, #126847); background: var(--ks-success-soft, #e1f7ed); border-color: transparent; }
.complete::before { background: var(--ks-success-soft, #c2e6d5); }
.line, .action, summary, #schema-status p { display: flex; align-items: center; gap: 6px; }
.line { justify-content: space-between; min-height: 31px; flex-wrap: wrap; }
strong, label { font-size: 15px; font-weight: 750; letter-spacing: -.015em; }
.action, summary { cursor: pointer; color: var(--action); font-size: 13px; font-weight: 670; }
.action {
  min-height: 31px; padding: 4px 10px; white-space: nowrap; border-radius: 7px;
  background: var(--ks-panel, white); border: 1px solid var(--line); text-decoration: none;
}
.action:hover, .action:focus-visible { background: var(--soft); border-color: var(--ks-accent-line, #e899bd); }
p { font-size: 13px; line-height: 1.55; margin: 5px 0 0; color: var(--muted); text-wrap: pretty; }
b { font-weight: 650; color: var(--ink); }
code { padding: 1px 5px; background: var(--ks-soft, #faf6f9); border-radius: 4px; font: 12px Geist, monospace; color: var(--ink); }
summary { display: inline-flex; margin-top: 6px; list-style: none; gap: 3px; }
summary::-webkit-details-marker { display: none; }
details[open] svg { transform: rotate(90deg); }
textarea {
  display: block; width: 100%; margin-top: 10px; padding: 10px 12px; box-sizing: border-box;
  background: var(--ks-panel, white); border: 1px solid var(--ks-field, #d7d2d9); border-radius: 8px;
  color: var(--ink); font: 12px/1.5 Geist, monospace; resize: vertical; min-height: 70px;
}
textarea::placeholder { font: 500 14px Manrope, sans-serif; color: var(--muted); opacity: .8; }
textarea[readonly] { height: 168px; background: var(--ks-soft); }
textarea[aria-invalid=true] { border-color: var(--ks-danger, #a9254d); }
:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }
#schema-status p { align-items: flex-start; margin-top: 8px; }
#schema-status svg { flex-shrink: 0; margin-top: 2px; }
.success { color: var(--ks-success, #126847); }
.warning { color: var(--ks-danger, #a9254d); }
@container (max-width: 366px) {
  li { padding-left: 33px; }
  strong, label { font-size: 14px; }
  .action { padding-inline: 8px; }
  .number { width: 24px; height: 24px; }
  li:not(:last-child)::before { left: 12px; }
  textarea { font-size: 16px; }
}
@media (max-height: 800px) { li + li { margin-top: 14px; } }
</style>
