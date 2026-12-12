<script setup>
import PromptButton from './PromptButton.vue'
import { setupPrompt, reviewPrompt, appPrompt } from '../../shared/prompts.mjs'
const prompts = { setup:setupPrompt, review:reviewPrompt, app:appPrompt }
defineProps({ kind:{ type:String, default:'setup' } })
</script>

<template>
  <div class="agent-prompt">
    <div>
      <strong>{{ kind === 'setup' ? 'Set up search with your coding agent' : kind === 'review' ? 'Review a migration' : 'Connect the app' }}</strong>
      <PromptButton :text="prompts[kind]" />
    </div>
    <details>
      <summary>Read the prompt</summary>
      <p>{{ prompts[kind] }}</p>
    </details>
  </div>
</template>

<style scoped>
.agent-prompt { border:1px solid var(--vp-c-divider); background:var(--vp-c-bg-soft); padding:16px 18px; margin:20px 0; border-radius:12px }
.agent-prompt>div { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px }
.agent-prompt :deep(.prompt-copy) { background:#ac245f; color:white; padding:7px 12px; font-size:13px }
summary { cursor:pointer; font-size:14px; color:var(--vp-c-text-2); width:fit-content }
p { white-space:pre-wrap; font-size:14px }
</style>
