<script setup>
import { computed, ref, watch, nextTick, useId, onUnmounted } from 'vue'
import { ArrowUpRight, Check, ChevronDown, Copy } from '@lucide/vue'
import ClientSetup from './ClientSetup.vue'
import { sdkNotice } from '../../shared/availability.mjs'
import CodeText from './CodeText.vue'
import { clientLabels, clientPreference, preference } from './preferences.mjs'

const props = defineProps({
  items: { type: Array, required: true },
  full: Boolean,
  platform: String,
  studio: Boolean,
})
const clients = Object.entries(clientLabels).map(([id, label]) => ({ id, label }))
const id = useId()
const panel = ref(null)
const tabs = ref(null)
const status = ref('Copy')
const framework = preference('framework', props.items.map(item => item.id), props.items[0].id)
const client = clientPreference()
const active = computed(() => {
  const language = props.platform ?? framework.value.value
  return props.items.find(item => item.id === language) ?? props.items[0]
})
const direct = computed(() => client.value.value === 'supabase')
const caption = computed(() => {
  if (direct.value) return 'Call the function with Supabase alone.'
  return sdkNotice(active.value.id) || 'Use the SDK with your Supabase client.'
})
const source = computed(() => direct.value ? active.value.native : active.value.code)
const html = computed(() => direct.value ? active.value.nativeHtml : active.value.html)
const guide = computed(() => '/clients/' + active.value.id + '?client=' + client.value.value)
let timer

function move(event, choices, setting) {
  const group = event.currentTarget
  const index = choices.findIndex(item => item.id === setting.value.value)
  const count = choices.length
  const keys = {
    ArrowLeft: (index + count - 1) % count,
    ArrowRight: (index + 1) % count,
    Home: 0,
    End: count - 1,
  }
  if (!Object.hasOwn(keys, event.key)) return
  event.preventDefault()
  setting.choose(choices[keys[event.key]].id)
  nextTick(() => group.querySelector('[aria-selected=true]')?.focus({ preventScroll: true }))
}

watch([source, active], () => {
  status.value = 'Copy'
  if (panel.value) panel.value.scrollTop = panel.value.scrollLeft = 0
  const tab = tabs.value?.querySelector('[aria-selected=true]')
  if (tab) tabs.value.scrollLeft = tab.offsetLeft - (tabs.value.clientWidth - tab.offsetWidth) / 2
}, { flush: 'post' })

async function copy() {
  const content = source.value
  try {
    await navigator.clipboard.writeText(content)
    if (content !== source.value) return
    status.value = 'Copied'
  } catch {
    window.getSelection()?.selectAllChildren(panel.value.querySelector('code'))
    status.value = 'Select and copy'
  }
  clearTimeout(timer)
  timer = setTimeout(() => { status.value = 'Copy' }, 2200)
}
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div class="frameworks" :class="{ complete: full }">
    <template v-if="!platform">
      <div ref="tabs" class="platforms" role="tablist" aria-label="Platform"
        @keydown="move($event, items, framework)">
        <button v-for="item in items" :id="id + item.id" :key="item.id"
          type="button" role="tab" :aria-controls="id + '-examples'"
          :tabindex="item.id === active.id ? 0 : -1" :aria-selected="item.id === active.id"
          :data-framework="item.id" @click="framework.choose(item.id)">
          {{ item.label }}
        </button>
      </div>
      <label class="select-platform">
        <span>Platform</span>
        <select :value="active.id" @change="framework.choose($event.target.value)">
          <option v-for="item in items" :key="item.id" :value="item.id">{{ item.label }}</option>
        </select>
        <ChevronDown :size="15" />
      </label>
    </template>
    <div :id="id + '-examples'" :role="platform ? undefined : 'tabpanel'"
      :aria-labelledby="platform ? undefined : id + active.id">
      <ClientSetup embedded :platform="active.id" :setup="active.setup" />
      <div class="tools">
        <div class="clients" role="tablist" aria-label="Client" @keydown="move($event, clients, client)">
          <button v-for="item in clients" :key="item.id" :id="id + item.id" type="button"
            role="tab" :aria-controls="id + '-code'" :aria-selected="client.value.value === item.id"
            :data-client="item.id" :tabindex="client.value.value === item.id ? 0 : -1"
            @click="client.choose(item.id)">
            {{ item.label }}
          </button>
        </div>
        <button type="button" class="copy-example" @click="copy" :aria-label="status + ' code'" aria-live="polite">
          <Check v-if="status === 'Copied'" :size="15" />
          <Copy v-else :size="15" />
          <span>{{ status }}</span>
        </button>
      </div>
      <div :id="id + '-code'" role="tabpanel" :aria-labelledby="id + client.value.value">
        <div class="caption">
          <span>{{ full ? active.file + ' · ' : '' }}{{ caption }}</span>
          <a v-if="!platform" :href="guide" :target="studio ? '_blank' : undefined" rel="noopener">{{ active.label }} guide <ArrowUpRight :size="13"/></a>
        </div>
        <div ref="panel" class="source-code" tabindex="0" :aria-label="active.label + ' code'">
          <div v-if="html" v-html="html" />
          <pre v-else><CodeText :source="source" /></pre>
        </div>
      </div>
      <div v-if="full && active.setup?.usage" class="usage">
        <span>Use it in your app</span>
        <code>{{ active.setup.usage }}</code>
      </div>
    </div>
  </div>
</template>

<style scoped>
.frameworks{text-align:left;margin:24px 0;min-width:0;max-width:100%;border-radius:14px;background:#211c27;color:#f8f3f9;border:1px solid #413745;font:13px/1.65 Geist,monospace;overflow:hidden;box-shadow:0 8px 22px #3613310b;container-type:inline-size}
.frameworks button,.caption a{display:inline-flex;flex:none;align-items:center;border:0;background:transparent;color:#d6cedb;cursor:pointer;gap:7px;padding:0 10px;height:43px;border-radius:0;font:inherit;white-space:nowrap;text-decoration:none}
.platforms,.tools,.clients,.caption{display:flex;align-items:center}
.usage{padding:15px 20px;border-top:1px solid #453c49;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}
.usage span{font:600 13px Manrope,sans-serif;color:#ffbad8}
.usage code{font:12px/1.6 Geist,monospace;white-space:pre;overflow:auto;background:none;color:#f8f3f9;padding:0}
.platforms{flex-wrap:wrap;position:relative;overflow:auto;padding:0 9px;border-bottom:1px solid #453c49;scrollbar-width:thin;background:#19161e}
.frameworks button:hover{color:white;background:#ffffff09}
.platforms [aria-selected=true]{color:white;box-shadow:inset 0 -2px #f684b9;background:#cf3f8010}
.tools,.caption{justify-content:space-between;color:#cbc0ce;padding:0 9px;font-size:12px}
.tools{border-bottom:1px solid #453c49;gap:5px;flex-wrap:wrap;padding-block:8px}
.tools button{height:32px;border-radius:7px}
.clients{padding:2px;gap:2px;background:#17131a;border:1px solid #443947;border-radius:9px}
.clients [aria-selected=true]{color:#ffc7e2;background:#503047;box-shadow:inset 0 0 0 1px #78445e}
.caption{padding:13px 19px 0;line-height:1.45;gap:9px;flex-wrap:wrap;font-family:var(--vp-font-family-base,sans-serif)}
.caption a{color:#ffbad8;height:auto;padding:0;gap:3px}
.caption a:hover{text-decoration:underline}
.frameworks :focus-visible{outline:2px solid #ffadd5;outline-offset:-2px}
.source-code{overflow:auto;max-height:440px;overscroll-behavior-x:contain}
.complete .source-code{max-height:min(65dvh,640px)}
.source-code :deep(pre),.source-code :deep(code){background:transparent!important;margin:0;padding:0;color:inherit;white-space:pre;word-break:normal;overflow:visible;font:inherit}
.source-code :deep(pre){width:max-content;min-width:100%;box-sizing:border-box;padding:16px 20px 22px;text-align:left}
.select-platform{display:none}
@container(max-width:560px){
  .platforms{display:none}
  .select-platform{position:relative;display:flex;align-items:center;justify-content:space-between;background:#19161e;padding:0 14px;color:#c4bbcb;font-size:12px}
  .select-platform svg{position:absolute;right:14px;pointer-events:none;color:#ffbad8}
  .select-platform select{flex:1;appearance:none;cursor:pointer;background:transparent;border:0;color:white;font:inherit;text-align:right;padding:12px 22px 12px 0}
  .select-platform option{color:#241e2c;background:white}
  .frameworks button{padding:0 8px;font-size:12px}
  .source-code :deep(pre){padding:14px;font-size:12px}
  .caption{padding:12px 14px 0}
}
@container(max-width:385px){
  .copy-example span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .frameworks button{padding:0 6px;font-size:11px}
  .tools{padding:7px 6px}
}
</style>
