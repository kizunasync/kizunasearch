import DefaultTheme from 'vitepress/theme-without-fonts'
import { defineAsyncComponent } from 'vue'
import { isolatePrivatePages } from './analytics.mjs'
import Layout from './Layout.vue'
import PlatformExamples from './PlatformExamples.vue'
import SearchFlow from './SearchFlow.vue'
import DocImage from './DocImage.vue'
import AgentPrompt from './AgentPrompt.vue'
import './style.css'
import './docs.css'

export default {
  extends: DefaultTheme, Layout,
  enhanceApp({ app, router }) {
    if (typeof window !== 'undefined') isolatePrivatePages(router, window)
    app.component('SearchComparison', defineAsyncComponent(() => import('./SearchComparison.vue')))
    app.component('SearchFlow', SearchFlow)
    app.component('DocImage', DocImage)
    app.component('AgentPrompt', AgentPrompt)
    app.component('CatalogList', defineAsyncComponent(() => import('./CatalogList.vue')))
    app.component('CommandPreview', defineAsyncComponent(() => import('./CommandPreview.vue')))
    app.component('ProductDemo', defineAsyncComponent(() => import('./ProductDemo.vue')))
    app.component('PlacesDemo', defineAsyncComponent(() => import('./Places.vue')))
    app.component('ClientSetup', defineAsyncComponent(() => import('./ClientSetup.vue')))
    app.component('PlatformExamples', PlatformExamples)
  }
}
