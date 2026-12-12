<script setup>
import { computed } from 'vue'

const props = defineProps({ source: { type: String, required: true } })
const tokens = computed(() => {
  const pattern = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:async|as|await|const|export|final|from|func|function|if|import|in|let|new|return|struct|throw|try|type|using|val|var|true|false|null|True|False|None)\b|(?<![\w.])-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?\b)/g
  return props.source.split(pattern).map((chunk, i) => ({
    chunk,
    kind: !(i % 2) ? '' : /^['"]/.test(chunk) ? 'string' : /^-?\d/.test(chunk) ? 'number' : 'keyword',
  }))
})
</script>

<template>
  <code><span v-for="(token, i) in tokens" :key="i" :class="token.kind">{{ token.chunk }}</span></code>
</template>

<style scoped>
.string{color:#a5d6ff}
.keyword{color:#ff9ba9}
.number{color:#c6afff}
</style>
