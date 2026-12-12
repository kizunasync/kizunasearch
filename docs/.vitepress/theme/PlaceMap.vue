<script setup>
import { computed, ref } from 'vue'
import { LocateFixed, MapPin, Move } from '@lucide/vue'
import { mapExtent } from '../../shared/places.mjs'

const props = defineProps({
  input: { type: Object, required: true },
  points: { type: Array, required: true },
  placeBindings: { type: Function, required: true },
  compact: Boolean,
})
const emit = defineEmits(['move', 'bounds'])
const diagram = ref(null)
const drag = ref(null)
const area = computed(() => props.input.extent || mapExtent)
const center = computed(() => props.input.extent ? props.input : { east: 0, north: 0 })
const origin = computed(() => drag.value ?? props.input)

function position({ east, north }) {
  return {
    left: 50 + 50 * (east - center.value.east) / area.value + '%',
    top: 50 - 50 * (north - center.value.north) / area.value + '%',
  }
}

const clamp = n => Math.max(-mapExtent, Math.min(mapExtent, Math.round(n)))
function point(event) {
  const bounds = diagram.value.getBoundingClientRect()
  const dx = (event.clientX - bounds.left) / bounds.width - 0.5
  const dy = (event.clientY - bounds.top) / bounds.height - 0.5
  return {
    east: clamp(center.value.east + dx * 2 * area.value),
    north: clamp(center.value.north - dy * 2 * area.value),
  }
}

function moveWithKeys(event) {
  const steps = { ArrowRight: [50, 0], ArrowLeft: [-50, 0], ArrowUp: [0, 50], ArrowDown: [0, -50] }
  if (!Object.hasOwn(steps, event.key)) return
  event.preventDefault()
  const [dx, dy] = steps[event.key]
  emit('move', { east: clamp(props.input.east + dx), north: clamp(props.input.north + dy) })
}

function dragStart(event) {
  if (event.button !== 0) return
  event.currentTarget.setPointerCapture(event.pointerId)
  drag.value = point(event)
}

function dragEnd(event) {
  if (!drag.value) return
  emit('move', point(event))
  drag.value = null
}

function selectOrigin(event) {
  if (!event.target.closest('button')) emit('move', point(event))
}
</script>

<template>
  <div>
    <div ref="diagram" class="map" :class="{ compact }" role="group" aria-label="Map of fictional cafés"
      @click="selectOrigin">
      <span class="circle" :style="{ ...position(origin), width: input.radius * 100 / area + '%' }" />
      <button v-for="place in points" :key="place.id" type="button" class="pin"
        :aria-label="place.label" v-bind="placeBindings(place.id, true)" :style="position(place)">
        <MapPin :size="compact ? 14 : 19" />
      </button>
      <button class="origin" type="button" :style="position(origin)" aria-label="Move origin with arrow keys or drag"
        @keydown="moveWithKeys" @pointerdown="dragStart" @pointercancel="drag = null"
        @pointermove="drag && (drag = point($event))" @pointerup="dragEnd">
        <Move :size="16" />
      </button>
      <span class="scale">{{ area * 2 }} m across</span>
    </div>
    <div v-if="!compact" class="tools">
      <button @click="emit('bounds', input.extent === 0 ? 650 : input.extent === 650 ? 350 : 0)">
        {{ input.extent === 350 ? 'Show full map' : input.extent ? 'Narrow to 700 m' : 'Search this area' }}
      </button>
      <button @click="emit('move', { east: 0, north: 0, extent: 0 })"><LocateFixed :size="14" />Reset</button>
    </div>
    <span v-if="!compact" class="hint">Move the origin by dragging, clicking the map or using the arrow keys.</span>
  </div>
</template>

<style scoped>
.map{position:relative;aspect-ratio:1;background:radial-gradient(#cf3f8045 1px,transparent 1px) 0 0/13px 13px,var(--vp-c-bg-soft);border:1px solid var(--vp-c-divider);border-radius:12px;overflow:hidden;cursor:crosshair}
.circle,.pin,.origin{position:absolute;transform:translate(-50%,-50%);aspect-ratio:1;border-radius:50%}
.circle{border:1px solid #cf3f80;background:#cf3f8012;pointer-events:none}
button{font-weight:600;color:var(--vp-c-brand-1);display:flex;align-items:center;justify-content:center;gap:5px;cursor:pointer}
.pin,.origin{width:28px;border:1px solid var(--vp-c-divider);box-shadow:0 3px 8px #34243716;background:var(--vp-c-bg);color:var(--vp-c-brand-1)}
.pin[aria-pressed=true]{background:#ac245f;color:white;z-index:1}
.pin[data-preview]{z-index:3;box-shadow:0 0 0 4px #cf3f8036,0 3px 8px #34243716}
.pin[data-preview][aria-pressed=false]{background:#ffbedb;color:#801143;border-color:#e35f99}
@media(prefers-reduced-motion:no-preference){.pin{transition:box-shadow .14s,background-color .14s,color .14s}}
.origin{cursor:grab;touch-action:none;z-index:2;color:var(--vp-c-bg);background:var(--vp-c-text-1);box-shadow:0 0 0 3px var(--vp-c-bg)}
.origin:active{cursor:grabbing}
.tools{display:flex;justify-content:space-between;flex-wrap:wrap;gap:7px;margin-top:10px;font-size:13px}
.hint,.scale{display:block;font-size:12px;line-height:1.55;color:var(--vp-c-text-2)}
.hint{margin-top:8px}
.scale{position:absolute;bottom:6px;left:8px;padding:3px 5px;background:var(--vp-c-bg);border-radius:5px;font:11px Geist,monospace;pointer-events:none}
button:focus-visible{outline:2px solid var(--vp-c-brand-1);outline-offset:2px}
.compact { --vp-c-bg: var(--ks-panel); --vp-c-bg-soft: var(--ks-subtle); --vp-c-brand-1: var(--ks-link); --vp-c-text-1: var(--ks-text); --vp-c-text-2: var(--ks-muted); --vp-c-divider: var(--ks-border); }
.compact .pin, .compact .origin { width: 25px; padding: 0; display: grid; place-items: center; }
.compact .pin:hover, .compact .origin:hover { outline: 2px solid #cf3f8066; outline-offset: 1px; }
.compact .scale { font-size: 10px; }
</style>
