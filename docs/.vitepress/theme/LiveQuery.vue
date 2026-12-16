<script setup>
import { Check, Copy } from '@lucide/vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import { liveExamples } from '../../shared/requests.mjs'
import CodeText from './CodeText.vue'
import FrameworkTabs from './FrameworkTabs.vue'

const props = defineProps({
  input: { type: Object, required: true },
  response: { type: [Array, Object], required: true },
  config: { type: Object, required: true },
})
const views = ['Request', 'Response', 'Config']
const detail = ref('Request')
const code = ref(null)
const copied = ref(false)
const examples = computed(() => liveExamples(props.input))
const source = computed(() => JSON.stringify(
  detail.value === 'Response' ? props.response : props.config, null, 2,
))
let timer

watch([source, detail], () => {
  copied.value = false
  code.value?.scrollTo(0, 0)
}, { flush: 'post' })

async function copy() {
  const text = source.value
  try {
    await navigator.clipboard.writeText(text)
    if (text !== source.value) return
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false }, 2000)
  } catch {
    if (code.value) window.getSelection()?.selectAllChildren(code.value)
  }
}

onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <div class="live">
    <div class="bar" role="group" aria-label="Inspect this search">
      <button v-for="item in views" :key="item" type="button"
        :aria-pressed="detail === item" @click="detail = item">
        {{ item }}
      </button>
    </div>
    <template v-if="detail === 'Request'">
      <p v-if="input.options?.tuning?.full_tolerance">
        This demo searches the public sample. To run the request on your table,
        <a href="/search/matching#full-tolerance">install custom matching</a> first.
      </p>
      <p v-if="input.page?.cursor">
        Use the <a href="/search/pages">cursor</a> from your previous response.
        Stop when <code>next_cursor</code> is null.
      </p>
      <p v-else-if="input.mode && input.mode !== 'lexical'">
        Create the <a href="/search/embeddings">query vector</a> from this phrase with
        the same model you used for the places in your database.
      </p>
      <FrameworkTabs :items="examples" />
    </template>
    <template v-else>
      <p v-if="detail === 'Config'">
        This is the configuration for the example table. Replace its columns and
        <a href="/setup/permissions">check the roles</a> before using it in your project.
      </p>
      <div class="json">
        <div class="copy">
          {{ detail === 'Config' ? 'kizunasearch.json' : 'JSON' }}
          <button type="button" @click="copy" aria-live="polite">
            <Check v-if="copied" :size="14" /><Copy v-else :size="14" />
            {{ copied ? 'Copied' : 'Copy' }}
          </button>
        </div>
        <pre ref="code" tabindex="0" :aria-label="detail"><CodeText :source="source" /></pre>
      </div>
    </template>
  </div>
</template>

<style scoped>
.live{margin:22px 0;min-width:0}
.bar{display:flex;align-items:center;gap:4px;border-bottom:1px solid var(--vp-c-divider);font-size:14px}
.bar button,.copy button{padding:10px 12px;font-weight:600;cursor:pointer}
.bar button{color:var(--vp-c-text-2)}
.bar button[aria-pressed=true]{color:var(--vp-c-brand-1);box-shadow:inset 0 -2px var(--vp-c-brand-1)}
.bar button:hover{color:var(--vp-c-brand-1)}
.live p{font-size:14px;margin:12px 0;line-height:1.6}
.live :deep(.frameworks){margin-top:14px}
.json{overflow:hidden;border-radius:13px;background:#211c27;color:#f8f3f9;border:1px solid #413745;font:13px/1.65 Geist,monospace;margin-top:14px}
.copy{display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 18px;font-size:12px;background:#19161e;border-bottom:1px solid #453c49;color:#d6cedb}
.copy button{display:inline-flex;align-items:center;gap:6px}
.copy button:hover{color:white}
.live :focus-visible{outline:2px solid var(--vp-c-brand-1);outline-offset:-2px}
.json :focus-visible{outline-color:#f986ba}
.json pre,.json :deep(code){font:inherit;color:inherit;background:transparent;white-space:pre;word-break:normal;padding:0;margin:0}
.json pre{max-height:360px;overflow:auto;padding:18px 20px}
@media(max-width:400px){.bar button{padding:10px 7px;font-size:13px}}
</style>
