<script setup>
import { ArrowRight, Search, Database, TableProperties } from '@lucide/vue'
</script>

<template>
  <figure class="flow" aria-label="How a search reaches your table">
    <div class="lane">
      <div class="node">
        <Search :size="20" aria-hidden="true" />
        <strong>Your app</strong>
        <code>headpones</code>
      </div>
      <ArrowRight class="connector" :size="18" aria-hidden="true" />
      <div class="node">
        <Database :size="20" aria-hidden="true" />
        <strong>Supabase RPC</strong>
        <span>Current session</span>
      </div>
      <ArrowRight class="connector" :size="18" aria-hidden="true" />
      <div class="node">
        <TableProperties :size="20" aria-hidden="true" />
        <strong>Postgres</strong>
        <span>Index + row policies</span>
      </div>
    </div>
    <figcaption>
      <span>Visible result</span>
      <strong>Wireless <mark>Headp</mark>h<mark>ones</mark></strong>
    </figcaption>
  </figure>
</template>

<style scoped>
.flow{margin:26px 0;background:var(--vp-c-bg-soft);border:1px solid var(--vp-c-divider);border-radius:14px;padding:24px;container-type:inline-size}
.lane,.node,figcaption{display:flex;align-items:center}
.lane{gap:10px}
.node{flex:1;flex-direction:column;background:var(--vp-c-bg);border:1px solid var(--vp-c-divider);box-shadow:0 3px 8px #260d2306;border-radius:10px;gap:6px;padding:17px 8px;color:var(--vp-c-brand-1);font-size:14px;text-align:center}
.node strong,figcaption strong{color:var(--vp-c-text-1)}
.node span,.node code,figcaption{font-size:12px;line-height:20px;color:var(--vp-c-text-2)}
.node code{padding:0 5px}
.connector{color:var(--vp-c-text-3)}
figcaption{justify-content:center;margin-top:20px;gap:12px;flex-wrap:wrap}
figcaption strong{font-size:15px}
mark{background:var(--ks-highlight);color:var(--ks-highlight-text);border-radius:3px}
@container(max-width:530px){.lane{flex-direction:column;gap:6px}.connector{transform:rotate(90deg)}.node{width:100%;flex-direction:row;flex-wrap:wrap;text-align:left;padding:12px;gap:9px}.node span,.node code{margin-left:auto}figcaption{gap:5px 10px}}
</style>
