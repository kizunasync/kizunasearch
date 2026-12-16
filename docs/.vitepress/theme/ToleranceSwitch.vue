<script setup>
const checked = defineModel({ type: Boolean, required: true })
</script>

<template>
  <label class="tolerance">
    <slot />
    <input type="checkbox" role="switch" v-model="checked" />
  </label>
</template>

<style scoped>
.tolerance {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
  color: var(--ks-muted);
  line-height: 1.4;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
}
.tolerance input {
  flex: none;
  appearance: none;
  width: 32px;
  height: 19px;
  border-radius: 12px;
  padding: 3px;
  margin: 0;
  background: var(--ks-muted);
  cursor: inherit;
}
.tolerance input::before {
  content: '';
  display: block;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: white;
}
.tolerance input:checked { background: var(--ks-button) }
.tolerance input:checked::before { transform: translateX(13px) }
.tolerance input:focus-visible { outline: 2px solid var(--ks-focus); outline-offset: 3px }
@media (forced-colors: active) {
  .tolerance input { appearance: auto }
  .tolerance input::before { content: none }
}
</style>
