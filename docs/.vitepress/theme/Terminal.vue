<script setup>
import { computed, onUnmounted, ref, useId } from 'vue'
import { ArrowRight, Check, Copy, Terminal } from '@lucide/vue'
import { version } from '../../generated/release.mjs'
import CodeText from './CodeText.vue'
import { setupPrompt } from '../../shared/prompts.mjs'
import { preference } from './preferences.mjs'
import PromptButton from './PromptButton.vue'

const runners = {
  npm: 'npx kizunasearch',
  pnpm: 'pnpm dlx kizunasearch',
  yarn: 'yarn dlx kizunasearch',
  bun: 'bunx kizunasearch'
}
const modes = {
  Interactive: {
    title: 'Start in your terminal',
    body: 'Open the CLI and choose how to connect. Pick a table with the arrow keys, select columns and review the SQL before you save it.',
    link: '/setup/cli', action: 'Read the CLI guide'
  },
  Commands: {
    title: 'Save a migration',
    body: 'Search product names and show the brand beside each result. This command writes search.sql in your project so you can review it with your team.',
    link: '/reference/cli#generate-a-migration', action: 'Explore the flags'
  },
  AI: {
    title: 'Give your agent the task',
    body: 'Copy the prompt into your coding agent. It asks the agent to inspect your schema, prepare SQL and wire up the search box. You approve database changes.',
    link: '/agents/start', action: 'Set up an agent'
  }
}
const selected = ref('Interactive')
const id = useId()
const tabs = ref(null)
const commandNode = ref(null)
const mode = computed(() => modes[selected.value])
const { value:manager, choose } = preference('pm', Object.keys(runners), 'npm')
const expanded = ref(false)
const copied = ref('')
const sql = ref('')
const error = ref('')
const loading = ref(false)

async function toggleSQL() {
  expanded.value = !expanded.value
  if (!expanded.value || sql.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const { plan } = await import('../../generated/planner.mjs')
    sql.value = plan({
      table: 'products', key: 'id', search: ['name'], return: ['name', 'brand'], fragments: true,
    }).sql
  } catch {
    error.value = 'The preview could not load. Reopen it to try again, or run the command to save the SQL.'
  } finally {
    loading.value = false
  }
}
const command = computed(() => {
  const run = runners[manager.value]
  if (selected.value === 'Interactive') return run
  const flags = ['--table products', '--key id', '--search name', '--return name,brand', '--fragments', '--out search.sql']
  return [run + ' plan', ...flags].join(' \\\n  ')
})

let timer

function selectMode(name) {
  selected.value = name
  expanded.value = false
  copied.value = ''
}

function move(event) {
  const names = Object.keys(modes)
  const index = names.indexOf(selected.value)
  const keys = { ArrowRight:(index + 1) % 3, ArrowLeft:(index + 2) % 3, Home:0, End:2 }
  if (!Object.hasOwn(keys, event.key)) return
  event.preventDefault()
  selectMode(names[keys[event.key]])
  tabs.value.children[keys[event.key]].focus()
}

async function copy() {
  const text = command.value
  try {
    await navigator.clipboard.writeText(text)
    copied.value = text
    clearTimeout(timer)
    timer = setTimeout(() => { copied.value = '' }, 2200)
  } catch {
    window.getSelection()?.selectAllChildren(commandNode.value)
  }
}
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <section class="terminal-block" id="cli">
    <div class="wrap cli-grid">
      <div class="cli-intro">
        <div class="eyebrow"><Terminal :size="18" /> KizunaSearch CLI · {{ version }}</div>
        <h2>{{ mode.title }}</h2>
        <p>{{ mode.body }}</p>
        <div ref="tabs" role="tablist" aria-label="Set up search" class="modes" @keydown="move">
          <button v-for="(_, name) in modes" :key="name" type="button" role="tab"
            :id="id + name" :aria-selected="name === selected" :aria-controls="id + '-example'"
            :tabindex="name === selected ? 0 : -1" @click="selectMode(name)">
            {{ name }}
          </button>
        </div>
        <a :href="mode.link" class="inline">{{ mode.action }} <ArrowRight :size="17" /></a>
      </div>
      <div class="shell" role="tabpanel" :id="id + '-example'" :aria-labelledby="id + selected">
        <template v-if="selected === 'AI'">
          <div class="shell-bar">
            <span>Agent prompt</span>
            <PromptButton />
          </div>
          <p class="prompt" tabindex="0">{{ setupPrompt }}</p>
        </template>
        <template v-else>
          <div class="shell-bar">
            <button v-for="(_, name) in runners" :key="name" type="button"
              :aria-pressed="manager === name" @click="choose(name)">{{ name }}</button>
            <button type="button" class="copy-command" @click="copy" aria-live="polite">
              <Check v-if="copied === command" :size="15" /><Copy v-else :size="15" />
              {{ copied === command ? 'Copied' : 'Copy' }}
            </button>
          </div>
          <div class="line"><span aria-hidden="true">$</span><code ref="commandNode" id="cli-command">{{ command }}</code></div>
          <template v-if="selected === 'Commands'">
            <button type="button" class="show" :aria-expanded="expanded" @click="toggleSQL">
              {{ expanded ? 'Hide SQL −' : 'Show generated SQL +' }}
            </button>
            <template v-if="expanded">
              <p v-if="loading" role="status">Preparing the migration…</p>
              <p v-else-if="error" role="alert">{{ error }}</p>
              <pre v-else tabindex="0" aria-label="Generated migration"><CodeText :source="sql" /></pre>
            </template>
          </template>
          <a v-else class="install" href="/reference/cli#choose-a-package-runner">Check your CLI version <ArrowRight :size="14" /></a>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.terminal-block { padding:84px 0; background:var(--ks-subtle); border-block:1px solid var(--ks-border) }
.cli-grid { display:grid; grid-template-columns:minmax(0,.92fr) minmax(0,1.16fr); gap:60px; align-items:center; min-height:280px }
.eyebrow { display:flex; gap:9px; align-items:center; color:var(--link); font-size:14px; font-weight:740; margin-bottom:14px }
.cli-intro p { font-size:17px; line-height:1.65; margin-top:18px; color:var(--muted); max-width:455px }
.modes { display:inline-flex; gap:3px; margin:22px 0; background:var(--ks-panel); border:1px solid var(--ks-border); padding:4px; border-radius:12px }
.modes button { padding:9px 15px; border-radius:8px; color:var(--ks-muted); font:550 14px Geist,monospace }
.modes button:hover { background:var(--ks-hover) }
.modes button[aria-selected=true] { background:var(--ks-tint); box-shadow:inset 0 0 0 1px var(--ks-accent-line); color:var(--ks-link) }
.cli-intro .inline { display:flex; width:fit-content }
.shell { border-radius:16px; min-width:0; font:14px/1.8 Geist,monospace; background:#231d28; color:#fef7fa; box-shadow:0 18px 38px -28px #68203d66 }
.shell-bar { padding:0 20px; display:flex; align-items:center; gap:20px; border-bottom:1px solid #443747 }
.shell button,.shell :deep(.prompt-copy) { color:#d3c8d7; padding:14px 0; line-height:1.7 }
.shell button:focus-visible,.shell :deep(.prompt-copy:focus-visible) { outline-offset:1px; outline:2px solid #ffacd5 }
.shell .shell-bar button[aria-pressed=true] { color:white; box-shadow:inset 0 -2px #f677b0 }
.shell .copy-command,.shell :deep(.prompt-copy) { margin-left:auto; font-size:13px }
.shell button:hover,.shell :deep(.prompt-copy:hover) { color:white }
.line { padding:24px; display:flex; gap:14px; overflow-wrap:anywhere }
.line span,.shell .install { color:#fca9cf }
.line code { white-space:pre-wrap; overflow-wrap:anywhere }
.shell .install { display:flex; align-items:center; gap:6px; margin:0 24px 18px; font-size:13px }
.shell .show { border-top:1px solid #443747; width:100%; font-size:13px; font-weight:580; color:white }
.shell [role=status],.shell [role=alert]{padding:0 18px 18px;color:#fce5f1}
.shell pre { overflow:auto; max-height:370px; padding:0 18px 18px; font-size:12px }
.shell .prompt { padding:20px 24px; white-space:pre-wrap; font:500 15px/1.7 Manrope,sans-serif; overflow:auto; max-height:255px }
@media(max-width:880px) {
  .cli-grid { grid-template-columns:minmax(0,1fr); gap:25px }
  .terminal-block { padding:50px 0 }
  .shell { font-size:12px }
  .shell-bar { gap:12px; padding:0 12px }
  .modes button { font-size:12px; padding:9px 10px }
}
</style>
