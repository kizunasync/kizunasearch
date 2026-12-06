<script setup>
import { ref, onUnmounted } from 'vue'
import { Check, Copy, Sparkles } from '@lucide/vue'
import { setupPrompt } from '../../shared/prompts.mjs'

const props = defineProps({
  text: { type: String, default: setupPrompt },
  label: { type: String, default: 'Copy prompt' },
  hero: Boolean
})
const copied = ref(false)
const fallback = ref(null)
let timer

async function copy() {
  try {
    await navigator.clipboard.writeText(props.text)
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false }, 2400)
  } catch {
    fallback.value.showModal()
    fallback.value.querySelector('textarea').select()
  }
}

onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <button class="prompt-copy" type="button" @click="copy" aria-live="polite">
    <Check v-if="copied" :size="16" />
    <Sparkles v-else-if="hero" :size="16" />
    <Copy v-else :size="15" />
    {{ copied ? 'Prompt copied' : label }}
  </button>
  <dialog ref="fallback" aria-label="Copy the setup prompt" class="prompt-fallback">
    <p>Copy this text into your coding agent.</p>
    <textarea readonly :value="text" aria-label="Agent prompt" />
    <button type="button" @click="fallback.close()">Close</button>
  </dialog>
</template>

<style scoped>
.prompt-copy { display:inline-flex; align-items:center; gap:7px; cursor:pointer; border-radius:7px; font-weight:680 }
.prompt-copy:focus-visible { outline:2px solid #cf3f80; outline-offset:4px }
.prompt-fallback { margin:auto; width:min(32rem,90vw); padding:22px; border:1px solid var(--ks-border); border-radius:14px; background:var(--ks-panel); color:var(--ks-text) }
.prompt-fallback::backdrop { background:#241b295e }
.prompt-fallback textarea { width:100%; min-height:14rem; margin:14px 0; font:14px/1.6 Manrope,sans-serif }
</style>
