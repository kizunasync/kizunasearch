<script setup>
import { onMounted, onUnmounted } from 'vue'
import { ArrowRight, ChevronRight } from '@lucide/vue'
import { replaceSection } from './section-links.mjs'

defineProps({ entries: { type: Array, required: true } })

function revealQuestion() {
  const section = document.getElementById(location.hash.slice(1))?.closest('.faq-card')
  if (section) section.open = true
}
function linkQuestion(event, id) {
  if (event.currentTarget.open) replaceSection(id)
  else if (location.hash === '#' + id) replaceSection('faq')
}
onMounted(() => {
  revealQuestion()
  window.addEventListener('hashchange', revealQuestion)
})
onUnmounted(() => window.removeEventListener('hashchange', revealQuestion))
</script>

<template>
  <section class="wrap home-faq" aria-labelledby="faq">
    <span id="questions-about-setup" aria-hidden="true"></span>
    <h2 id="faq">FAQ</h2>
    <details v-for="entry in entries" :key="entry.id" class="faq-card" @toggle="linkQuestion($event, entry.id)">
      <summary>
        <h3 :id="entry.id">
          <ChevronRight class="chevron" :size="19" aria-hidden="true" />
          {{ entry.question }}
        </h3>
      </summary>
      <p><template v-for="(part, index) in entry.parts" :key="index"><a v-if="part.href" :href="part.href">{{ part.text }}</a><component v-else-if="part.tag" :is="part.tag">{{ part.text }}</component><template v-else>{{ part.text }}</template></template></p>
    </details>
    <a class="inline faq-more" href="/faq">Read the full FAQ <ArrowRight :size="16" aria-hidden="true"/></a>
    <div class="actions">
      <a class="primary" href="/studio">Open Studio <ArrowRight :size="17" aria-hidden="true"/></a>
      <a class="secondary" href="/guide">Follow the setup guide</a>
    </div>
  </section>
</template>

<style scoped>
.home-faq { padding-block: 74px 76px }
.home-faq :is(h2,h3), #questions-about-setup { scroll-margin-top: 114px }
.home-faq h2 { margin-bottom: 30px }
.faq-card {
  background: var(--ks-panel);
  border: 1px solid var(--ks-border);
  border-radius: 12px;
  margin-top: 12px;
}
.faq-card[open] { background: var(--ks-subtle) }
.faq-card summary { list-style: none; cursor: pointer; border-radius: 11px }
.faq-card summary::-webkit-details-marker { display: none }
.faq-card summary:focus-visible { outline: 2px solid var(--ks-focus); outline-offset: 3px }
.faq-card h3 {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin: 0;
  padding: 18px 22px;
  font-size: 17px;
  font-weight: 680;
  letter-spacing: -.02em;
  line-height: 1.5;
}
.chevron { flex: none; margin-top: 4px; color: var(--ks-link) }
.faq-card[open] .chevron { transform: rotate(90deg) }
.faq-card summary:hover, .faq-card[open] h3 { color: var(--ks-link) }
.faq-card p {
  margin: -2px 0 0;
  padding: 0 34px 22px 53px;
  max-width: 930px;
  font-size: 16px;
  line-height: 1.7;
  color: var(--ks-muted);
}
.faq-card p a { color: var(--ks-link); text-decoration: underline; text-underline-offset: 3px; font-weight: 650 }
.faq-card p code { color: var(--ks-text); font-size: .92em }
.faq-more { margin-top: 25px }
.home-faq .actions { margin-top: 32px }
@media (prefers-reduced-motion: no-preference) {
  .chevron { transition: transform .18s ease }
}
@media (max-width: 680px) {
  .home-faq { padding-block: 44px }
  .faq-card h3 { padding: 15px 14px; gap: 7px; font-size: 15px }
  .faq-card p { padding: 0 16px 18px 40px; font-size: 15px }
  .chevron { margin-top: 2px }
}
</style>
