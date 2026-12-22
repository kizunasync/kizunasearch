<script setup>
import DefaultTheme from 'vitepress/theme-without-fonts'
import { useData } from 'vitepress'
import DocsSearch from 'vitepress/dist/client/theme-default/components/VPNavBarSearch.vue'
import { ArrowUpRight, ArrowRight, BookOpen, Check, Copy, Download, Search } from '@lucide/vue'
import { defineAsyncComponent, ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { version } from '../../generated/release.mjs'
import { clientLabels, clientPreference, preference } from './preferences.mjs'
import { trackSections } from './section-links.mjs'
import PromptButton from './PromptButton.vue'
import Blueprint from './Blueprint.vue'
import CookieChoice from './CookieChoice.vue'
import HomeFaq from './HomeFaq.vue'
import Playground from './Playground.vue'

function manageCookies(event) {
  event.currentTarget.dispatchEvent(new Event('kizuna:cookies', { bubbles: true }))
}

const Studio = defineAsyncComponent(() => import('./Studio.vue'))
const HomeExamples = defineAsyncComponent(() => import('./HomeExamples.vue'))
const { frontmatter, page, isDark } = useData()
function syncAppearance() {
  isDark.value = document.documentElement.classList.contains('dark')
}
const DocsLayout = DefaultTheme.Layout
const raised = ref(false)
const backgroundPaused = ref(false)
const pageCopy = ref('Copy page')
let resetCopy

async function copyPage() {
  const link = '/' + page.value.relativePath
  try {
    const response = await fetch(link)
    if (!response.ok || !response.headers.get('Content-Type')?.includes('markdown')) throw Error()
    const text = await response.text()
    if (link !== '/' + page.value.relativePath) return
    await navigator.clipboard.writeText(text)
    pageCopy.value = 'Page copied'
  } catch {
    pageCopy.value = 'Download Markdown instead'
  }
  clearTimeout(resetCopy)
  resetCopy = setTimeout(() => { pageCopy.value = 'Copy page' }, 2400)
}

onUnmounted(() => clearTimeout(resetCopy))
const updateHeader = () => { raised.value = window.scrollY > 32 }
onMounted(() => {
  updateHeader()
  window.addEventListener('scroll', updateHeader, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', updateHeader))
const managers = ['npm','pnpm','yarn','bun']
const pm = preference('pm', managers, 'npm')
const client = clientPreference()
function syncTabs() {
  for (const group of document.querySelectorAll('.vp-code-group')) {
    const inputs = [...group.querySelectorAll('.tabs input')]
    const targets = [pm.value.value, clientLabels[client.value.value]]
    const index = inputs.findIndex(input => targets.includes(input.nextElementSibling?.textContent.trim()))
    if (index < 0) continue
    inputs[index].checked = true
    const blocks = group.querySelector('.blocks')
    Array.from(blocks.children).forEach((block,i) => block.classList.toggle('active', i === index))
  }
}
function selectTab(event) {
  if (!event.target.matches('.vp-code-group .tabs input')) return
  const label = event.target.nextElementSibling?.textContent.trim()
  const key = Object.keys(clientLabels).find(key => clientLabels[key] === label)
  if (key) client.choose(key)
  else pm.choose(label)
}
onMounted(() => {
  syncAppearance()
  window.addEventListener('kizuna:appearance', syncAppearance)
  syncTabs()
  document.addEventListener('change', selectTab)
  watch(() => page.value.relativePath, (_, previous, onCleanup) => {
    const root = document.querySelector('.ss-home #main, .VPDoc main .vp-doc')
    if (root) onCleanup(trackSections(root, { initial: previous === undefined }))
  }, { immediate: true, flush: 'post' })
})
onUnmounted(() => {
  window.removeEventListener('kizuna:appearance', syncAppearance)
  document.removeEventListener('change', selectTab)
})
watch([pm.value, client.value], syncTabs, { flush:'post' })
watch(() => page.value.relativePath, async () => {
  await nextTick()
  pm.restore()
  client.restore()
  syncTabs()
})
</script>

<template>
  <Studio v-if="frontmatter.studio">
    <DocsSearch class="compact-doc-search" />
  </Studio>
  <DocsLayout v-else-if="!frontmatter.home">
    <template #nav-bar-content-after>
      <a class="star-nav" href="https://github.com/kizunasync/kizunasearch" target="_blank" rel="noopener">Star on GitHub</a>
      <ks-appearance class="docs-appearance" />
    </template>
    <template #nav-screen-content-after>
      <a class="star-mobile" href="https://github.com/kizunasync/kizunasearch" target="_blank" rel="noopener">Star on GitHub <ArrowUpRight :size="16" /></a>
    </template>
    <template #doc-after>
      <div class="legal-links">
        <a href="/privacy">Privacy</a><a href="/terms">Terms</a>
        <button type="button" @click="manageCookies">Cookie settings</button>
      </div>
    </template>
    <template #doc-before>
      <div class="doc-toolbar">
        <button class="copy-page" type="button" @click="copyPage" aria-live="polite">
          <Check v-if="pageCopy === 'Page copied'" :size="15" /><Copy v-else :size="15" />{{ pageCopy }}
        </button>
        <span>{{ version }}</span>
        <a :href="'/' + page.relativePath" download><Download :size="15"/>Markdown</a>
      </div>
    </template>
    <template #aside-outline-after>
      <a class="edit-page" :href="'https://github.com/kizunasync/kizunasearch/edit/main/docs/site/' + page.relativePath" target="_blank" rel="noopener">Find an error? Edit this page</a>
      <div class="doc-extra">
        <a href="/examples/playground"><Search :size="16"/>Try the playground</a>
        <a href="/studio"><ArrowRight :size="16"/>Configure search</a>
      </div>
      <div class="doc-extra">Need full offline support for Supabase?
        <a href="https://kizunasync.com/">Use KizunaSync for free <ArrowUpRight :size="14"/></a>
      </div>
    </template>
  </DocsLayout>
  <div v-else class="ss-home">
  <a class="skip" href="#main">Skip to content</a>
  <header class="bar" :class="{ raised }">
    <nav class="wrap" aria-label="Main">
      <a href="/" class="brand"><img alt="Home" width="38" height="38" src="/mark.svg">KizunaSearch</a>
      <div class="links">
        <a href="/examples/playground">Playground</a>
        <a href="/studio">Studio</a>
        <a href="#cli">CLI</a>
        <a href="/intro">Docs</a>
        <a href="/compare" class="reference compare-nav">Compare</a>
        <a href="/examples/platforms" class="reference">Examples</a>
        <a class="reference" href="/agents/start">For agents</a>
      </div>
      <a href="https://github.com/kizunasync/kizunasearch" class="sister" aria-label="KizunaSearch on GitHub">GitHub <ArrowUpRight :size="16"/></a>
      <div class="nav-tools"><DocsSearch class="compact-doc-search" /><ks-appearance /></div>
    </nav>
  </header>
  <main id="main">
      <div class="opening" :class="{ 'motion-paused': backgroundPaused }">
        <section class="top" id="playground">
          <Blueprint v-model:paused="backgroundPaused" />
          <div class="wrap hero">
            <div class="lead">
              <div class="preview"><span></span>{{ version }}</div>
              <h1>Search built for<br>Supabase.</h1>
              <p>Supercharge your existing <a href="https://supabase.com/">Supabase</a> project with fast full-text search, fuzzy matching and geosearch powered by <a href="https://pgroonga.github.io/">PGroonga</a> and <a href="https://postgis.net/">PostGIS</a>.</p>
              <div class="actions">
                <a class="primary" href="/studio">Open Studio <ArrowRight :size="17"/></a>
                <a class="secondary" href="/intro"><BookOpen :size="18"/>Read the docs</a>
              </div>
              <div class="hero-agent">
                <PromptButton hero label="Copy setup prompt" />
                <a href="/agents/start">for your coding agent</a>
              </div>
            </div>
            <Playground/>
          </div>
        </section>
        <a class="cross" href="https://kizunasync.com/">
          <div class="wrap">
            <span class="kmark" lang="ja" aria-hidden="true">絆</span>
            <span>Need full offline support for Supabase?</span>
            <span class="cross-action">Use KizunaSync for free <ArrowUpRight :size="17" aria-hidden="true"/></span>
          </div>
        </a>
      </div>
      <section class="wrap adoption" id="how-it-works">
        <h2>Go from a table to a search box</h2>
        <p class="adoption-copy">With a separate search service, you need to copy existing rows, forward every update and keep permissions in sync. KizunaSearch generates the indexes and functions for the table you already have. You can do the setup yourself or hand it to your agent.</p>
        <div class="steps">
          <div><span>01</span><h3>Choose your fields</h3><p>Open Studio, select a table and check the columns you want people to search. Choose which other fields to show alongside each match.</p><a href="/studio">Open Studio →</a></div>
          <div><span>02</span><h3>Review the migration</h3><p>Inspect the indexes, function and roles. Apply the SQL in your Supabase project when you’re ready. Postgres keeps the index current as rows change.</p><a href="/setup/deployment">Review the SQL →</a></div>
          <div><span>03</span><h3>Search as your user</h3><p>Call the function from your app and test it with two accounts. Each should see the records its existing policies allow.</p><a href="/examples/platforms">Connect your app →</a></div>
        </div>
      </section>
      <HomeExamples />
      <div class="home-band">
        <HomeFaq :entries="frontmatter.homeFaq" />
      </div>
  </main>
  <footer><div class="wrap">
    <a href="/" class="brand"><img alt="Home" width="28" height="28" src="/mark.svg">KizunaSearch</a>
    <a href="/intro">Docs</a><a href="/guide">Quick start</a><a href="/faq">FAQ</a><a href="/compare">Compare</a><a href="/examples/cmdk">Command palette</a><a href="/examples/places">Nearby cafés</a><a href="/search/geo">Geosearch</a><a href="/agents/start">Agent docs</a><a href="/llms.txt">llms.txt</a><a href="https://github.com/kizunasync/kizunasearch" target="_blank" rel="noopener">Star on GitHub</a>
    <div class="legal-links">
      <span>Built by <a href="https://smartsquad.io/">Smart Squad</a></span>
      <span><a href="mailto:team@smartsquad.io">Contact</a></span>
      <a href="/privacy">Privacy</a><a href="/terms">Terms</a>
      <button type="button" @click="manageCookies">Cookie settings</button>
    </div>
  </div></footer>
  </div>
  <CookieChoice />
</template>
