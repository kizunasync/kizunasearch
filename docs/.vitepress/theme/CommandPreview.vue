<script setup>
import { ArrowUpRight } from '@lucide/vue'
</script>

<template>
  <a href="/demos/cmdk" target="_blank" rel="noopener" class="command-preview">
    <img src="/cmdk.png" width="1200" height="675" alt="Four audio products in the command palette" loading="lazy" />
    <span>Open the live command palette <ArrowUpRight :size="17" /></span>
  </a>
</template>

<style scoped>
.command-preview { display:block; border:1px solid var(--vp-c-divider); border-radius:14px; overflow:hidden; text-decoration:none; margin-block:24px }
.command-preview img { display:block; width:100%; height:auto; margin:0; border:0; border-radius:0 }
.command-preview span { display:flex; justify-content:center; align-items:center; gap:8px; padding:14px 16px; color:white; background:#ad245f; font-weight:700; font-size:15px }
.command-preview:hover span { background:#95204f }
</style>
