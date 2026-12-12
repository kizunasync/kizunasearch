<script setup>
import { defineAsyncComponent } from 'vue'
import FrameworkTabs from './FrameworkTabs.vue'
import quick from '../../generated/quick.mjs'
const FullExamples = defineAsyncComponent(() => import('./FullExamples.vue'))
defineProps({ full: Boolean, platform: String })
</script>

<template>
  <FullExamples v-if="full" :platform="platform" />
  <FrameworkTabs v-else :items="quick" :platform="platform" />
</template>
