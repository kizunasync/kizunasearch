<script setup>
import { computed, nextTick, onUnmounted, ref, useId, watch } from 'vue'
import { CircleHelp } from '@lucide/vue'

defineProps({
  text: { type: String, required: true },
  label: String,
  accent: Boolean,
})
const active = defineModel()
const id = useId()
const trigger = ref(null)
const bubble = ref(null)
const visible = computed(() => active.value === id)
const position = ref({})
let timer

function close() {
  clearTimeout(timer)
  if (visible.value) active.value = null
}

function keepOpen() {
  clearTimeout(timer)
}

function leave() {
  clearTimeout(timer)
  timer = setTimeout(close, 160)
}

async function open() {
  clearTimeout(timer)
  active.value = id
  await nextTick()
  if (!visible.value || !trigger.value || !bubble.value) return
  const anchor = trigger.value.getBoundingClientRect()
  const { width, height } = bubble.value.getBoundingClientRect()
  const below = anchor.bottom + 8
  const above = anchor.top - height - 8
  const top = below + height > innerHeight - 10 && above > 10 ? above : below
  position.value = {
    left: Math.max(10, Math.min(innerWidth - width - 10, anchor.left + (anchor.width - width) / 2)) + 'px',
    top: Math.max(10, Math.min(innerHeight - height - 10, top)) + 'px',
  }
}

function outside(event) {
  if (!trigger.value?.contains(event.target) && !bubble.value?.contains(event.target)) close()
}

function escape(event) {
  if (event.key === 'Escape') close()
}

watch(visible, (shown, _, cleanup) => {
  if (!shown) return
  document.addEventListener('keydown', escape)
  document.addEventListener('pointerdown', outside, true)
  window.addEventListener('resize', close)
  cleanup(() => {
    document.removeEventListener('keydown', escape)
    document.removeEventListener('pointerdown', outside, true)
    window.removeEventListener('resize', close)
  })
})
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <button ref="trigger" class="tip" :class="{ accent }" type="button" :aria-describedby="id" :aria-label="label"
    @mouseenter="open" @mouseleave="leave" @focus="open" @click="open" @blur="close">
    <span><slot /></span><CircleHelp :size="14" aria-hidden="true" />
  </button>
  <span v-show="visible" :id="id" ref="bubble" class="help-pop" role="tooltip" :style="position"
    @mouseenter="keepOpen" @mouseleave="leave">{{ text }}</span>
</template>

<style scoped>
.tip {
  appearance: none; display: inline-flex; align-items: center; gap: 6px; min-height: 24px;
  max-width: 100%; padding: 0; border: 0; border-radius: 4px; background: transparent;
  cursor: help; font: inherit; color: inherit; text-align: left; vertical-align: middle;
}
.tip.accent { color: var(--action); font-weight: 650; }
.tip svg { flex: none; }
.tip:hover span, .tip:focus-visible span { text-decoration: underline dotted; text-underline-offset: 4px; }
.tip:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }
.help-pop {
  position: fixed; z-index: 20; border-radius: 10px; box-sizing: border-box;
  width: min(306px, 100vw - 20px); max-height: calc(100dvh - 20px); overflow: auto;
  background: var(--ks-tip, #291e2d); color: var(--ks-tip-text, white);
  font: 520 13px/1.55 Manrope, sans-serif; text-align: left; padding: 12px 14px;
  white-space: normal; box-shadow: 0 6px 26px #170f1d33;
}
</style>
