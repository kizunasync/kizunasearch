<script setup>
import { Check, ChevronDown, Copy } from '@lucide/vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import { clientSetup } from '../../generated/client-setup.mjs'
import CodeText from './CodeText.vue'

const props = defineProps({
  platform: { type: String, default: 'vanilla' },
  setup: Object,
  embedded: Boolean,
})
const info = computed(() => props.setup ?? clientSetup(props.platform))
const panel = ref(null)
const status = ref('Copy')
let timer

watch(info, () => {
  status.value = 'Copy'
  panel.value?.scrollTo(0, 0)
})

async function copy() {
  const source = info.value.source
  try {
    await navigator.clipboard.writeText(source)
    if (source !== info.value.source) return
    status.value = 'Copied'
  } catch {
    if (!panel.value) return
    panel.value.closest('details').open = true
    window.getSelection()?.selectAllChildren(panel.value.querySelector('code'))
    status.value = 'Select and copy'
  }
  clearTimeout(timer)
  timer = setTimeout(() => { status.value = 'Copy' }, 2000)
}

onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div class="client-setup" :class="{ embedded }">
    <details :key="platform">
      <summary>
        <ChevronDown :size="15" aria-hidden="true" />
        <span>Initialize Supabase</span>
        <span class="filename">{{ info.file }}</span>
      </summary>
      <div class="hint">{{ info.note }}</div>
      <div ref="panel" class="source" tabindex="0" :aria-label="'Supabase setup in ' + info.file">
        <div v-if="info.html" v-html="info.html" />
        <pre v-else><CodeText :source="info.source" /></pre>
      </div>
    </details>
    <button type="button" class="copy-setup" :aria-label="status + ' Supabase setup'" @click="copy">
      <Check v-if="status === 'Copied'" :size="15" /><Copy v-else :size="15" />
      <span aria-live="polite">{{ status }}</span>
    </button>
  </div>
</template>

<style scoped>
.client-setup{
  position:relative;min-width:0;margin:20px 0;overflow:hidden;
  color:#f8f3f9;background:#211c27;border:1px solid #413745;
  font:13px/1.65 Geist,monospace;text-align:left;border-radius:13px;container-type:inline-size
}
.client-setup.embedded{margin:0;border:0;border-bottom:1px solid #504253;border-radius:0}
.client-setup details{position:relative;margin:0;padding:0;border:0;background:transparent}
.client-setup summary{margin:0!important;display:flex;align-items:center;gap:8px;list-style:none;padding:0 100px 0 16px;cursor:pointer;min-height:42px;color:#ffbad8;font:600 13px/1.5 Manrope,sans-serif}
.client-setup summary::-webkit-details-marker{display:none}
.client-setup summary svg{flex:none}
.client-setup details:not([open]) summary svg{transform:rotate(-90deg)}
.client-setup summary:hover{color:white}
.filename{color:#c6bbcb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;font:12px/1.45 Geist,monospace}
.client-setup .copy-setup{position:absolute;top:4px;right:9px;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;padding:0 10px;border:0;border-radius:7px;background:transparent;cursor:pointer;color:#d6cedb;font:12px/1.4 Geist,monospace}
.client-setup .copy-setup:hover{background:#ffffff09;color:white}
.client-setup :focus-visible{outline:2px solid #ffadd5;outline-offset:-2px}
.hint{padding:0 20px 1px;font:500 13px/1.6 Manrope,sans-serif;color:#d3c8d7}
.source{overflow:auto;max-height:368px;overscroll-behavior-x:contain}
.client-setup .source :deep(pre),.client-setup .source :deep(code){background:transparent!important;margin:0;padding:0;color:inherit;white-space:pre;word-break:normal;overflow:visible;font:inherit}
.client-setup .source :deep(pre){width:max-content;min-width:100%;box-sizing:border-box;padding:14px 20px 20px;text-align:left}
@container(max-width:500px){
  .hint{padding:0 14px}
  .client-setup summary{padding:0 52px 0 12px}
  .client-setup .copy-setup span{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
  .client-setup .source :deep(pre){padding:12px 14px 16px;font-size:12px}
}
@container(max-width:350px){.filename{display:none}}
</style>
