import { defineConfig } from 'vitepress'
import { demoApi } from '../scripts/demo-api.mjs'

import { organization } from '../shared/organization.mjs'
import { homeFaq } from '../shared/home-faq.mjs'
import { origin, productDescription, sidebar } from '../navigation.mjs'
import { version } from '../generated/release.mjs'

const publisher = {
  '@type': 'Organization', '@id': organization['@id'],
  name: organization.name, url: organization.url,
}
const site = {
  '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/',
  name: 'KizunaSearch', publisher, inLanguage: 'en',
}
const image = origin + '/images/og.png'
const imageDescription = 'KizunaSearch finds four headphones for “headpones” and highlights the letters that match.'
const animation = 'A search for “headpones” finds four products. The next query, “wispeker”, finds Wireless Speaker.'

function openGraphImage(url, format, description) {
  // VitePress merges repeated meta properties unless each image has its own IDs.
  const tag = (field, content) => ['meta', {
    property: field ? 'og:image:' + field : 'og:image',
    content,
    id: 'preview-' + format + '-' + (field || 'url'),
  }]
  return [
    tag('', url),
    tag('type', 'image/' + format),
    tag('width', '1200'),
    tag('height', '630'),
    tag('alt', description),
  ]
}

function describePage(page, url) {
  const home = page.relativePath === 'index.md'
  const studio = page.relativePath === 'studio.md'
  const legal = ['privacy.md', 'terms.md'].includes(page.relativePath)
  const document = {
    '@type': home || studio || legal ? 'WebPage' : 'TechArticle',
    '@id': url + '#page', isPartOf: { '@id': site['@id'] }, name: page.title,
    headline: page.title, author: publisher, publisher, inLanguage: 'en',
    url, description: page.description, image,
  }
  const graph = [organization, site, document]
  if (home || studio) {
    document.mainEntity = { '@id': url + '#application' }
    graph.push({
      '@type': 'WebApplication', '@id': document.mainEntity['@id'],
      name: studio ? 'KizunaSearch Studio' : 'KizunaSearch', url, publisher,
      image, applicationCategory: 'DeveloperApplication', operatingSystem: 'Web',
      softwareVersion: version, description: page.description,
      featureList: ['Typo-tolerant search', 'Match highlighting', 'PostGIS geosearch', 'Vector search'],
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

export default defineConfig({
  lang: 'en-US',
  title: 'KizunaSearch',
  description: productDescription,
  srcDir: 'site',
  cleanUrls: true,
  // Prefetching each visible sidebar link downloads dozens of unrelated guides.
  router: { prefetchLinks: false },
  appearance: false,
  vue: { template: { compilerOptions: { isCustomElement: tag => tag === 'ks-appearance' } } },
  themeConfig: {
    logo: { src: '/mark.svg', alt: 'Home' },
    sidebar,
    nav: [
      { text: 'Playground', link: '/examples/playground' },
      { text: 'Studio', link: '/studio' },
      { text: 'Docs', link: '/intro', activeMatch: '^/(intro|guide|faq|compare|getting-started|setup|search|sdk|examples/(?!playground)|recipes|clients)' },
      { text: 'Reference', link: '/reference/rpc', activeMatch: '^/reference/' },
      { text: 'For agents', link: '/agents/start', activeMatch: '^/agents/' },
      { text: 'KizunaSync', link: 'https://kizunasync.com/' }
    ],
    editLink: { pattern: 'https://github.com/kizunasync/kizunasearch/edit/main/docs/site/:path', text: 'Find an error? Edit this page' },
    outline: { level: [2, 3], label: 'On this page' },
    search: { provider: 'local', options: { miniSearch: { searchOptions: { fuzzy: 0.22, prefix: true } } } },
    docFooter: { prev: 'Previous', next: 'Next' }
  },
  sitemap: {
    hostname: origin,
    transformItems: items => [...items, { url: 'demos/cmdk' }],
  },
  head: [
    ['script', { src: '/assets/appearance.js' }],
    ['link', { rel: 'stylesheet', href: '/assets/appearance.css' }],
    ['link', { rel: 'icon', href: '/mark.png', type: 'image/png', sizes: '44x44' }],
    ['link', { rel: 'icon', href: '/mark.svg', type: 'image/svg+xml' }],
    ['link', { rel: 'alternate', href: '/llms.txt', type: 'text/plain', title: 'Agent documentation' }],
    ['meta', { name: 'theme-color', content: '#CF3F80' }],
    ['meta', { property: 'og:site_name', content: 'KizunaSearch' }],
    ['meta', { property: 'og:locale', content: 'en_US' }],
    ['meta', { name: 'author', content: 'Smart Squad' }]
  ],
  transformPageData(page) {
    if (page.relativePath === 'index.md') page.frontmatter.homeFaq = homeFaq
  },
  transformHead({ pageData }) {
    if (pageData.isNotFound) return [['meta', { name: 'robots', content: 'noindex, follow' }]]
    const url = origin + '/' + pageData.relativePath.replace(/(?:index)?\.md$/, '')
    return [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:type', content: ['index.md', 'studio.md', 'privacy.md', 'terms.md'].includes(pageData.relativePath) ? 'website' : 'article' }],
      ...openGraphImage(image, 'png', imageDescription),
      ...openGraphImage(origin + '/images/og-animated.gif', 'gif', animation),
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:image', content: image }],
      ['meta', { name: 'twitter:image:alt', content: imageDescription }],
      ['meta', { name: 'twitter:title', content: pageData.title }],
      ['meta', { name: 'twitter:description', content: pageData.description }],
      ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }],
      ['script', { type: 'application/ld+json' }, JSON.stringify(describePage(pageData, url)).replaceAll('<', '\\u003c')],
      ['meta', { property: 'og:title', content: pageData.title }],
      ['meta', { property: 'og:description', content: pageData.description || productDescription }]
    ]
  },
  vite: {
    build: { assetsInlineLimit: 0 },
    plugins: [{
      name: 'kizunasearch-demo-api',
      apply: 'serve',
      configureServer(server) {
        const serve = demoApi()
        server.middlewares.use((req, res, next) => serve(req, res, next).catch(next))
      },
    }],
  }
})
