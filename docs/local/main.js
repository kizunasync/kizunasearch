import { createApp } from 'vue'
import 'vitepress/dist/client/theme-default/styles/base.css'
import '../.vitepress/theme/style.css'
import Studio from '../.vitepress/theme/Studio.vue'
createApp(Studio).mount('#app')
