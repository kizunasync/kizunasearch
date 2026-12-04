<script setup>
import FrameworkTabs from './FrameworkTabs.vue'
import items from '../../generated/full.mjs'
defineProps({ platform: String })
</script>
<template>
  <FrameworkTabs :items="items" :platform="platform" full />
</template>
