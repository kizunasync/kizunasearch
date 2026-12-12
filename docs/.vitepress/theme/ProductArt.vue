<script setup>
import { computed } from 'vue'
import { Mic, Speaker, Ear, Drum, Piano, Guitar, Cable, Disc3, Radio, SlidersHorizontal, Music, AudioLines } from '@lucide/vue'
const props = defineProps({ product: Object })
const palettes = {
  1: ['#e9edf3', '#596673', '#26323e', '#0b1520', '#b8c1ce'],
  2: ['#f2ebff', '#c3acf5', '#8163ba', '#4a3982', '#f1eaff'],
  3: ['#e6f2ec', '#9bbda9', '#477665', '#214238', '#effcf4'],
  8: ['#fff0dc', '#edb877', '#b27340', '#6c4028', '#ffefd1']
}
const art = [
  [/microphone|mic |pop filter/i, Mic], [/earbuds/i, Ear], [/speaker|monitor|amplifier/i, Speaker],
  [/drum|pad|cymbal/i, Drum], [/guitar|bass/i, Guitar], [/piano|keyboard|synth/i, Piano],
  [/cable|adapter/i, Cable], [/turntable|vinyl|phono|record /i, Disc3], [/player|radio|cassette/i, Radio],
  [/mixer|interface|controller|pedal/i, SlidersHorizontal], [/recorder|sampler/i, AudioLines]
]
const icon = computed(() => art.find(([pattern]) => pattern.test(props.product.name))?.[1] ?? Music)
const c = computed(() => palettes[props.product.id])
const id = computed(() => 'product-' + props.product.id)
</script>
<template>
  <div class="art" aria-hidden="true" :style="{backgroundColor:c?.[0]}">
    <svg v-if="c" viewBox="0 0 64 64" fill="none">
      <defs>
        <linearGradient :id="id" x1=".2" y1="0" x2=".9" y2=".6">
          <stop :stop-color="c[4]"/><stop offset=".22" :stop-color="c[1]"/>
          <stop offset=".66" :stop-color="c[2]"/><stop offset="1" :stop-color="c[3]"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="56" rx="19" ry="2" :fill="c[3]" opacity=".1"/>
      <g :transform="product.id % 2 === 1 ? 'rotate(-17 32 32)' : 'rotate(16 32 32)'">
        <path d="M13 38C4 2 60 2 51 38" :stroke="c[3]" stroke-width="6" stroke-linecap="round"/>
        <path d="M12 34C6 1 58 1 52 34" :stroke="'url(#'+id+')'" stroke-width="5" stroke-linecap="round"/>
        <path d="M15 21Q30 -1 49 21" :stroke="c[4]" opacity=".52" stroke-width="1.5"/>
        <g v-for="side in [0,1]" :key="side" :transform="side?'translate(64 0) scale(-1 1)':''">
          <rect x="10" y="27" width="5" height="14" rx="2.5" :fill="c[2]"/>
          <g transform="rotate(-12 18 42)">
            <rect x="9" y="34" width="14" height="19" rx="7" :fill="'url(#'+id+')'"/>
            <rect x="16" y="31" width="11" height="25" rx="5.5" :fill="c[3]"/>
            <rect x="16" y="31" width="9" height="24" rx="4.5" :fill="'url(#'+id+')'"/>
            <path d="M19 34Q17 35 17 42" :stroke="c[4]" stroke-linecap="round" opacity=".6"/>
          </g>
        </g>
      </g>
    </svg>
    <component v-else :is="icon" :size="24"/>
  </div>
</template>
