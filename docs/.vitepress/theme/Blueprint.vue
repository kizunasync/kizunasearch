<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { Pause, Play } from '@lucide/vue'

const contour = 'M45 281 395 74q16-9 33 0l345 201q16 10 0 20L428 498q-16 9-33 0L45 296q-14-8 0-15Z'
const pulses = [
  { width: 1.8, opacity: .35, length: 68 },
  { width: 2, opacity: .8, length: 26 },
  { width: 11, opacity: .16, length: .1 },
  { width: 4.5, opacity: 1, length: .1 },
]
const diagram = ref(null)
const paused = defineModel('paused', { type: Boolean, default: false })
const visible = ref(true)
let observer

onMounted(() => {
  if (!('IntersectionObserver' in window)) return
  observer = new IntersectionObserver(([entry]) => { visible.value = entry.isIntersecting })
  observer.observe(diagram.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <svg
    ref="diagram"
    class="blueprint"
    :class="{ still: paused || !visible }"
    viewBox="0 0 820 680"
    fill="none"
    aria-hidden="true"
    preserveAspectRatio="xMidYMid slice"
  >
    <defs>
      <pattern id="nodes" patternUnits="userSpaceOnUse" width="20" height="20">
        <circle cx="1" cy="1" r="1" fill="#ce6199" opacity=".4"/>
      </pattern>
      <radialGradient id="air" gradientTransform="translate(.56 .53) rotate(90) scale(.52 .6)">
        <stop stop-color="var(--ks-tint)"/>
        <stop offset="1" stop-color="var(--ks-halo)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#air)"/>
    <rect width="100%" height="100%" fill="url(#nodes)"/>
    <g v-for="i in 4" :key="i" :transform="'translate(0,' + (i - 1) * 23 + ')'">
      <g class="layer" :style="{ '--phase': -1.8 * (i - 1) - 0.6 + 's' }">
        <path :d="contour" stroke="var(--ks-accent-line)" stroke-width="1.1" opacity=".78"/>
        <g class="flow" stroke="#cf3f80" stroke-linecap="round">
          <path
            v-for="pulse in pulses"
            :key="pulse.width"
            :d="contour"
            pathLength="1000"
            :stroke-width="pulse.width"
            :opacity="pulse.opacity"
            :stroke-dasharray="pulse.length + ' ' + (500 - pulse.length)"
            :style="{ '--tail': pulse.length + 'px' }"
          />
        </g>
        <g fill="var(--ks-panel)" stroke="#cf3f80" stroke-width="1.8">
          <template v-if="i === 1">
            <circle cx="145" cy="222" r="4"/>
            <circle cx="679" cy="220.2" r="4"/>
          </template>
          <template v-if="i === 4">
            <circle cx="683" cy="348" r="4"/>
            <circle cx="106" cy="331.2" r="4"/>
          </template>
        </g>
      </g>
    </g>
  </svg>
  <button
    type="button"
    class="motion-control"
    :aria-label="paused ? 'Play background animation' : 'Pause background animation'"
    :title="paused ? 'Play background animation' : 'Pause background animation'"
    @click="paused = !paused"
  >
    <component :is="paused ? Play : Pause" :size="14" aria-hidden="true" />
  </button>
</template>

<style scoped>
.blueprint { pointer-events: none; }
.flow, .motion-control { display: none; }

@media (prefers-reduced-motion: no-preference) {
  .layer { animation: drift 7.2s ease-in-out var(--phase) infinite; }
  .flow { display: inline; }
  .flow path {
    animation: travel 7.2s linear var(--phase) infinite;
  }
  .still .layer, .still .flow path { animation-play-state: paused; }
  .motion-control {
    position: absolute;
    bottom: 14px;
    right: 18px;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    color: var(--ks-link);
    background: var(--ks-nav);
    border: 1px solid var(--ks-border);
  }
  .motion-control:hover, .motion-control:focus-visible { color: var(--ks-link); border-color: #cf3f80; background: var(--ks-panel); }
}
@media (max-width: 930px) {
  .motion-control { bottom: 5px; right: 10px; }
}
@keyframes travel {
  from { stroke-dashoffset: var(--tail); }
  to { stroke-dashoffset: calc(var(--tail) - 500px); }
}
@keyframes drift {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}
</style>
