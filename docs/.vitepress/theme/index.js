import DefaultTheme from 'vitepress/theme-without-fonts'
import { isolatePrivatePages } from './analytics.mjs'
import Layout from './Layout.vue'
import ClientSetup from './ClientSetup.vue'
import PlatformExamples from './PlatformExamples.vue'
import SearchComparison from './SearchComparison.vue'
import SearchFlow from './SearchFlow.vue'
import DocImage from './DocImage.vue'
import AgentPrompt from './AgentPrompt.vue'
import CatalogList from './CatalogList.vue'
import CommandPreview from './CommandPreview.vue'
import ProductDemo from './ProductDemo.vue'
import PlacesDemo from './Places.vue'
import './style.css'
import './docs.css'

export default {
  extends: DefaultTheme, Layout,
  enhanceApp({ app, router }) {
    if (typeof window !== 'undefined') isolatePrivatePages(router, window)
    app.component('SearchComparison', SearchComparison)
    app.component('SearchFlow', SearchFlow)
    app.component('DocImage', DocImage)
    app.component('AgentPrompt', AgentPrompt)
    app.component('CatalogList', CatalogList)
    app.component('CommandPreview', CommandPreview)
    app.component('ProductDemo', ProductDemo)
    app.component('PlacesDemo', PlacesDemo)
    app.component('ClientSetup', ClientSetup)
    app.component('PlatformExamples', PlatformExamples)
  }
}
