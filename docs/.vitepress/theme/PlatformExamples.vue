<script setup>
import { defineAsyncComponent } from 'vue'
const QuickExamples = defineAsyncComponent(() => import('./QuickExamples.vue'))
const FullExamples = defineAsyncComponent(() => import('./FullExamples.vue'))
defineProps({ full: Boolean, platform: String })
</script>

<template>
  <FullExamples v-if="full" :platform="platform" />
  <QuickExamples v-else :platform="platform" />
</template>
