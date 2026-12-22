<script setup>
import { ArrowRight } from '@lucide/vue'
import CliExample from './Terminal.vue'
import Nearby from './Nearby.vue'
</script>

<template>
  <CliExample/>
  <section class="wrap how" id="example">
    <div>
      <h2>Keep your Supabase client</h2>
      <p>Pass your existing client to the KizunaSearch SDK and search by table name. Switch to Supabase RPC to call the function directly. Both use the same session and return the same ranked rows.</p>
      <a href="/clients/overview" class="inline">Choose your client <ArrowRight :size="17"/></a><br>
      <a href="/examples/platforms" class="inline">See all platform examples <ArrowRight :size="17"/></a>
    </div>
    <PlatformExamples />
  </section>
  <div class="home-band">
    <section class="wrap how example-card" id="cmdk">
      <div>
        <div class="preview">React · cmdk</div>
        <h2>Search from the keyboard</h2>
        <p>Connect a command palette to your own table. Keep the database ranking, highlight the matching letters and open a result with Enter.</p>
        <a class="inline" href="/demos/cmdk" target="_blank" rel="noopener">Try it in a new tab <ArrowRight :size="17"/></a>
        <br>
        <a class="inline" href="/examples/cmdk">Build the command palette <ArrowRight :size="17"/></a>
      </div>
      <a href="/demos/cmdk" target="_blank" rel="noopener" aria-label="Try the command palette in a new tab"><img src="/cmdk.png" width="1200" height="675" loading="lazy" alt="A React command palette showing four headphone matches"/></a>
    </section>
  </div>
  <div class="home-band">
    <Nearby />
  </div>
  <div class="home-band">
    <section class="wrap compare-home" id="compare" aria-label="Supabase search comparison">
      <h2>When is Supabase search enough?</h2>
      <p>For a single text filter, Supabase can handle the query in one call. If people misspell names or expect ranked results with highlights, KizunaSearch generates the SQL for you. Choose one of 27 queries to compare the same 128 products.</p>
      <SearchComparison compact />
      <div class="compare-actions">
        <a class="primary compare-link" href="/compare">Check the complete comparison <ArrowRight :size="17" aria-hidden="true"/></a>
        <a class="inline" href="/compare#kizunasearch-settings">Explore KizunaSearch settings <ArrowRight :size="16" aria-hidden="true"/></a>
      </div>
    </section>
  </div>
</template>
