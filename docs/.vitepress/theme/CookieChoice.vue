<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { X } from '@lucide/vue'
import { analyticsAllowed, grantChoice, privacySignal, promptForConsent, readChoice, saveChoice, syncAnalytics } from './analytics.mjs'

const { page } = useData()
const visible = ref(false)
const stored = ref(null)
const automatic = ref(false)
const limited = ref(false)
const unavailable = ref('')
let trigger

function refresh() {
  const allowed = analyticsAllowed(window)
  stored.value = readChoice(window)
  limited.value = !allowed
  automatic.value = promptForConsent(window)
  visible.value = automatic.value
  syncAnalytics(window)
}

function open(event) {
  trigger = event.target
  visible.value = true
  unavailable.value = ''
  requestAnimationFrame(() => document.getElementById('ks-reject')?.focus())
}

function choose(accepted) {
  const saved = accepted ? grantChoice(window) : saveChoice(window, false)
  if (!saved && accepted) {
    if (privacySignal(window)) {
      visible.value = false
      syncAnalytics(window)
      trigger?.focus()
      return
    }
    unavailable.value = 'Your browser couldn’t save that choice.'
    return
  }
  stored.value = accepted
  syncAnalytics(window)
  if (!saved) {
    automatic.value = false
    unavailable.value = 'Analytics is off on this page. Your browser couldn’t remember your choice for future visits.'
    return
  }
  visible.value = false
  trigger?.focus()
}

function dismiss() {
  if (automatic.value) choose(false)
  else {
    visible.value = false
    trigger?.focus()
  }
}

function onStorage() {
  if (stored.value !== readChoice(window)) refresh()
}

onMounted(() => {
  refresh()
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onStorage)
  window.addEventListener('kizuna:cookies', open)
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  window.removeEventListener('pageshow', onStorage)
  window.removeEventListener('kizuna:cookies', open)
})
watch(() => page.value.relativePath, refresh, { flush: 'post' })
</script>

<template>
  <section v-if="visible" class="cookie-choice" role="region" aria-labelledby="cookie-choice-label"
    @keydown.esc="dismiss">
    <strong id="cookie-choice-label">Allow analytics cookies?</strong>
    <button class="dismiss" type="button" :aria-label="automatic ? 'Decline analytics' : 'Close'" @click="dismiss">
      <X :size="17" />
    </button>
    <p>Smart Squad uses Google Analytics to see which guides people read.
      Analytics stays off in Studio and on the example pages.
      <a href="/privacy#optional-analytics" target="_blank" rel="noopener">Privacy policy</a></p>
    <p v-if="!limited && !automatic && stored === null">Analytics is on by default in this browser. Select Decline to turn it off.</p>
    <p v-if="stored === undefined && !limited && !unavailable">Analytics is off because we couldn’t read your cookie settings.</p>
    <p v-if="typeof stored === 'boolean' && !unavailable">You previously {{ stored ? 'allowed' : 'declined' }} analytics.</p>
    <p v-if="limited">Analytics is off on this page or in this browser.</p>
    <p v-if="unavailable" role="alert">{{ unavailable }}</p>
    <div>
      <button id="ks-reject" type="button" @click="choose(false)">Decline</button>
      <button type="button" @click="choose(true)">Allow analytics</button>
    </div>
  </section>
</template>

<style scoped>
.cookie-choice {
  position: fixed; inset: auto auto max(18px, env(safe-area-inset-bottom)) 20px; z-index: 120;
  width: min(390px, calc(100vw - 40px)); max-height: 85dvh; overflow-y: auto;
  padding: 21px; color: var(--vp-c-text-1); background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider); box-shadow: 0 12px 48px #29182f22; border-radius: 17px;
  font: 14px/1.6 'Manrope Variable', sans-serif;
}
strong { font-size: 16px; }
.dismiss { position: absolute; top: 9px; right: 10px; padding: 10px; }
p { margin: 9px 0; color: var(--vp-c-text-2); }
a { color: var(--vp-c-brand-1); text-decoration: underline; }
div { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 16px; }
div button {
  flex: 1 1 120px; min-height: 42px; padding: 6px; border: 1px solid var(--vp-c-divider);
  border-radius: 9px; background: var(--vp-c-bg-soft); font-weight: 650;
}
div button:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
</style>
