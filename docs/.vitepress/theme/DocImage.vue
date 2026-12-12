<script setup>
import { ref } from 'vue'
import { Expand, X } from '@lucide/vue'

defineProps({
  src: { type: String, required: true },
  alt: { type: String, required: true },
})
const dialog = ref(null)
</script>

<template>
  <figure class="capture">
    <button type="button" :aria-label="'Enlarge screenshot. ' + alt" @click="dialog.showModal()">
      <img :src="src" :alt="alt" width="1440" height="900" loading="lazy" />
      <span><Expand :size="15" /> Enlarge</span>
    </button>
    <figcaption>{{ alt }}</figcaption>
    <dialog ref="dialog" aria-label="Expanded screenshot" @click.self="dialog.close()">
      <button class="dismiss" type="button" aria-label="Close screenshot" @click="dialog.close()">
        <X :size="18" />
      </button>
      <img v-if="dialog" :src="src" :alt="alt" loading="lazy" />
    </dialog>
  </figure>
</template>

<style scoped>
.capture{margin:26px 0;max-width:100%}
.capture>button{display:block;cursor:zoom-in;position:relative;overflow:hidden;border:1px solid var(--vp-c-divider);border-radius:13px;margin:0;width:100%;box-shadow:0 6px 16px #28132408}
.capture img{display:block;width:100%;height:auto}
.capture button span,.dismiss{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;font:600 12px/1.5 var(--vp-font-family-base);border:1px solid var(--ks-field);border-radius:7px;color:var(--ks-text);background:var(--ks-nav);box-shadow:0 2px 5px #1111}
.capture button span{position:absolute;bottom:12px;right:12px}
figcaption{text-align:center;font:13px/1.6 var(--vp-font-family-base);color:var(--vp-c-text-2);margin:12px auto 0}
dialog{background:transparent;padding:0;border:0;border-radius:12px;max-height:95dvh;max-width:95vw;margin:auto}
dialog::backdrop{background:#120c1ad9}
dialog img{max-width:none;min-width:min(920px,1440px)}
.dismiss{position:fixed;right:3vw;top:3dvh;padding:10px;cursor:pointer;z-index:2}
body:has(dialog[open]){overflow:hidden}
</style>
