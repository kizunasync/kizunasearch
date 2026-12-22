<script setup>
import FrameworkTabs from './FrameworkTabs.vue'
import items from '../../generated/quick.mjs'
defineProps({ platform: String })
</script>

<template>
  <FrameworkTabs :items="items" :platform="platform" />
</template>
