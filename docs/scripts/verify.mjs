import { readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { loadLocalSearchIndex } from 'vitepress/dist/client/theme-default/support/local-search.js'
import config from '../.vitepress/config.mjs'
import { platforms } from '../generated/snippets.mjs'
import { canonicalTuning, tuningDefaults } from '../generated/tuning.mjs'
import { features, observations, overview, tuningExamples } from '../shared/comparison.mjs'
import { homeFaq } from '../shared/home-faq.mjs'
import { pages, origin, productDescription } from '../navigation.mjs'
import assert from 'node:assert/strict'
const dist = '.vitepress/dist/'
const file = name => readFileSync(dist + name, 'utf8')
const list = readdirSync(dist, { recursive: true })
const privatePath = /(^|\/)(rust-probe|studio|skill|plans|kizunasearch|queue\.json|CONVENTIONS\.md|PLAN\.md)(\/|$)/
const publicSkill = '.well-known/skills/kizunasearch'
for (const path of list.filter(path => privatePath.test(path))) {
  assert(path === publicSkill || path.startsWith(publicSkill + '/'), path)
}
for (const name of ['robots.txt', 'sitemap.xml', 'llms.txt', 'llms-full.txt', 'catalog.sql', 'mark.svg']) {
  assert.ok(file(name).trim().length, name)
}
assert(file('index.html').includes('href="/mark.png"'), 'Missing PNG icon link')
for (const [name, width, height] of [
  ['mark.png', 44, 44],
  ['images/og.png', 1200, 630],
  ['images/github.png', 1280, 640],
  ['images/og-animated.gif', 1200, 630],
]) {
  const bytes = readFileSync(dist + name)
  assert(bytes.length < 1_000_000, name)
  if (name.endsWith('.png')) {
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG', name)
    assert.equal(bytes.readUInt32BE(16), width, name)
    assert.equal(bytes.readUInt32BE(20), height, name)
  } else {
    assert.equal(bytes.toString('ascii', 0, 6), 'GIF89a', name)
    assert.equal(bytes.readUInt16LE(6), width, name)
    assert.equal(bytes.readUInt16LE(8), height, name)
    assert(bytes.includes('NETSCAPE2.0'), 'Missing animation loop')
  }
}
const discovery = JSON.parse(file('.well-known/agent-skills/index.json'))
const [skill] = discovery.skills
assert.equal(skill.name, 'kizunasearch')
assert.equal(skill.type, 'archive')
assert.equal(skill.digest, 'sha256:' + createHash('sha256').update(readFileSync(dist + skill.url.slice(1))).digest('hex'))
const [legacy] = JSON.parse(file('.well-known/skills/index.json')).skills
assert.deepEqual(legacy.files.toSorted(), [
  'SKILL.md', 'references/diagnostics.md', 'references/geo-and-ai.md', 'references/search.md', 'references/setup.md',
])
assert.deepEqual(
  list.filter(path => path.startsWith(publicSkill + '/')).toSorted(),
  ['references', ...legacy.files].map(path => publicSkill + '/' + path).sort(),
)
for (const path of legacy.files) assert(file('.well-known/skills/kizunasearch/' + path).includes('KizunaSearch'))
const searchFile = list.find(path => /^assets\/chunks\/@localSearchIndexroot\.[\w-]+\.js$/.test(path))
assert(searchFile, 'Missing the root documentation search index')
const searchData = await import(new URL('../' + dist + searchFile, import.meta.url))
const docsSearch = loadLocalSearchIndex(searchData.default, config.themeConfig.search.options.miniSearch)
for (const [term, target] of [['vu', '/clients/vue'], ['pgroonga', '/setup/pgroonga'], ['kotlin', '/clients/kotlin']]) {
  const match = docsSearch.search(term)[0]
  assert.equal(match?.id.split('#')[0], target, 'Search results for ' + term)
}

const index = JSON.parse(file('docs/index.json'))
assert.equal(index.pages.length, pages.length)
assert.equal(new Set(index.pages.map(page => page.id)).size, pages.length)
assert.equal(pages.length, readdirSync('site', { recursive: true }).filter(f => f.endsWith('.md')).length)
const publicSlugs = new Set([
  ...pages.map(page => page.slug),
  ...legacy.files.map(name => publicSkill + '/' + name.slice(0, -3)),
])
for (const f of list.filter(name => /\.(html|md)$/.test(name) && !['404.html', 'demos/cmdk.html'].includes(name))) {
  assert(publicSlugs.has(f.replace(/\.(html|md)$/, '')), 'Unexpected page ' + f)
}
const urls = new Set([...index.pages.map(page => page.url), origin + '/demos/cmdk'])
for (const page of index.pages) {
  for (const section of page.sections) urls.add(section.url)
}
for (const page of index.pages) {
  const slug = new URL(page.source).pathname.slice(1)
  const md = file(slug)
  assert(md.startsWith('# '))
  assert.doesNotMatch(md, /(?:\bvendor\/|\.tgz\b|file:\.{1,2}\/|install-the-local-alpha|CLI and client)/, slug)
  if (/\bsupabase\s*\.rpc\(|\bwithSearch\(supabase\)/.test(md)) {
    assert.match(md, /Initialize Supabase in |createClient\(/, slug + ' needs a Supabase client')
  }
  assert.doesNotMatch(md, /<ClientSetup|<PlatformExamples|<AgentPrompt|<CommandPreview|<DocImage|<ProductDemo|<PlacesDemo|<SearchFlow|<SearchComparison|\/roadmap\//, page.id)
  assert.equal(createHash('sha256').update(md).digest('hex'), page.sha256)
  assert(file('sitemap.xml').includes('<loc>' + page.url + '</loc>'), page.url)
  assert(file('llms-full.txt').includes(md.trim()))
  for (const [, target] of md.matchAll(/\]\((https:\/\/[^)]+)\)/g)) {
    const link = new URL(target)
    link.search = ''
    if (link.origin === origin && !urls.has(link.href)) {
      assert(list.includes(link.pathname.slice(1)) && !link.hash, page.id + ' points to ' + target)
    }
  }
  assert(file('llms.txt').includes(page.source))
  const html = file(slug.replace('.md', '.html'))
  if (slug !== 'index.md' && slug !== 'studio.md') {
    const edit = 'https://github.com/kizunasync/kizunasearch/edit/main/docs/site/' + slug
    assert(html.includes('href="' + edit + '"'), page.id + ' needs the correct source link')
    assert(html.includes('Find an error? Edit this page'), page.id)
    assert(html.includes('Star on GitHub'), page.id)
  }
  if (page.id === 'sdk/javascript') {
    const examples = [...md.matchAll(/^\| `([a-z_]+): [^`]+` \| /gm)].map(match => match[1])
    assert.deepEqual(examples.sort(), Object.keys(tuningDefaults).sort(), 'Document each request setting in the SDK guide')
  }
  if (page.id === 'faq') {
    assert.equal((md.match(/^### /gm) ?? []).length, 27)
    for (const { id, question } of homeFaq) {
      assert(html.includes('id="' + id + '"'), id)
      const block = source => source.split('### ' + question + '\n')[1]?.split(/\n(?:## |### |\[Read the full FAQ\])/)[0].trim()
      assert(block(md), question)
      assert.equal(block(file('index.md')), block(md), question)
    }
  }
  if (page.id === 'index') {
    assert.equal(homeFaq.length, 6)
    assert.equal((html.match(/class="faq-card"/g) ?? []).length, homeFaq.length)
    assert(html.includes('href="/faq"'))
  }
  if (page.id === 'setup/cli' || page.id === 'reference/cli') {
    for (const runner of ['npx', 'bunx', 'pnpm dlx', 'yarn dlx']) {
      assert(md.includes('\n' + runner + ' kizunasearch\n'), runner + ' should work without an installed CLI')
    }
  }
  if (page.id === 'index' || page.id === 'compare') {
    const expected = page.id === 'index' ? [] : features
    if (page.id === 'index') {
      assert(html.includes('Check the complete comparison'))
      assert(!html.includes('id="use-cases"'))
      assert(!html.includes('class="compare-tabs"'))
      assert(!html.includes('class="tuning"'))
      assert(html.includes('href="/compare#kizunasearch-settings"'))
    }
    assert.deepEqual([...html.matchAll(/data-feature="([^"]+)"/g)].map(match => match[1]), expected.map(row => row.id))
    if (page.id === 'compare') {
      assert(overview.every(Boolean), 'Each key difference must refer to a comparison row')
      const covered = new Set(features.flatMap(row => Object.keys(row.example ?? {})))
      assert.deepEqual(covered, new Set([...Object.keys(tuningDefaults), 'fields']), 'Cover all matching settings and field overrides')
      const textFields = ['name', 'sku'].map(name => ({ name, type: 'text' }))
      assert.equal(observations.length, 27)
      assert.equal(tuningExamples.length, 14)
      assert.equal(new Set(tuningExamples.map(example => example.label)).size, tuningExamples.length)
      for (const example of tuningExamples) {
        assert(md.includes(example.why), example.label)
        for (const side of [example.before, example.after]) assert(md.includes(JSON.stringify(side.tuning)), side.title)
      }
      assert.match(md, /## Compare search results[\s\S]+\| Query \|[\s\S]+## Compare features[\s\S]+\| Feature \|[\s\S]+## What the SDK adds/)
      assert(md.includes('## KizunaSearch settings'))
      assert.equal(new Set(features.map(row => row.id)).size, features.length)
      for (const feature of features) {
        assert(md.includes(feature.source), feature.source)
        assert(md.includes(feature.name) && md.includes(feature.note), feature.id)
        const cells = feature.shared ? [feature.basic, feature.shared] : [feature.basic, feature.indexed, feature.tuned]
        for (const cell of cells) assert(md.includes(cell.text), feature.id)
        if (feature.example) {
          assert.deepEqual(canonicalTuning(feature.example, textFields), feature.example, feature.id)
          assert(md.includes('`' + JSON.stringify(feature.example) + '`'), feature.id)
          assert(feature.indexed && feature.tuned, feature.id)
        }
      }
      for (const { q, basic, offWithout, off, fullWithout, full } of observations) {
        assert(md.includes('| `' + q + '` | ' + [basic.length, offWithout.total, off.total, fullWithout.total, full.total].join(' | ') + ' |'), q)
      }
    }
  }
  assert(html.includes('rel="canonical" href="' + page.url + '"'), page.url)
  const metadata = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)?.[1] ?? 'null')
  assert(metadata?.['@graph']?.some(node => node['@type'] === 'Organization' && node.email && node.logo && node.sameAs?.length), page.url)
  const poster = origin + '/images/og.png'
  assert(metadata['@graph'].some(node => node.url === page.url && node.description && node.image === poster))
  assert(html.includes('name="twitter:image" content="' + poster + '"'), page.url)
  const tags = field => [...html.matchAll(new RegExp('property="og:image' + field + '" content="([^"]+)"', 'g'))]
    .map(match => match[1])
  assert.deepEqual(tags(''), [poster, origin + '/images/og-animated.gif'], page.url)
  assert.deepEqual(tags(':type'), ['image/png', 'image/gif'], page.url)
  assert.deepEqual(tags(':width'), ['1200', '1200'], page.url)
  assert.deepEqual(tags(':height'), ['630', '630'], page.url)
  assert.equal(tags(':alt').length, 2, page.url)
  assert(!/\/Users\/|sb_secret_|VERCEL_TOKEN|cursor-developer/.test(html))
}
const documents = new Map()
for (const name of list.filter(name => name.endsWith('.html'))) {
  const html = file(name)
  const path = name === 'index.html' ? '/' : '/' + name.slice(0, -5)
  documents.set(path, { html, ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])) })
}
for (const [path, { html }] of documents) {
  for (const [, target] of html.matchAll(/<(?:a|img|link|script)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    const link = new URL(target, origin + path)
    if (link.origin !== origin) continue
    const doc = documents.get(link.pathname.replace(/\.html$/, ''))
    const message = path + ' points to ' + target
    assert(doc || list.includes(link.pathname.slice(1)), message)
    if (link.hash && doc) assert(doc.ids.has(decodeURIComponent(link.hash.slice(1))), message)
  }
}
for (const name of list.filter(name => name.endsWith('.html'))) {
  const page = file(name)
  for (const [, attrs] of page.matchAll(/<details([^>]*)>\s*<summary[^>]*>(?:(?!<\/summary>)[^])*?<span[^>]*>Initialize Supabase<\/span>/g)) {
    assert(!/\bopen\b/.test(attrs), name + ' should start with setup collapsed')
  }
}
const front = file('index.html')
const lead = front.match(/<div class="lead"[^>]*>[^]*?<p[^>]*>([^]*?)<\/p>/)?.[1]
assert.equal(lead?.replace(/<[^>]+>/g, ''), productDescription, 'Homepage description')
for (const attr of ['name="description"', 'name="twitter:description"', 'property="og:description"']) {
  assert(front.includes(attr + ' content="' + productDescription + '"'), attr)
}
for (const name of ['index.md', 'intro.md', 'llms.txt', 'llms-full.txt']) {
  assert(file(name).includes(productDescription), name + ' product description')
}
assert.match(front, /<a [^>]*class="cross"[^>]*href="https:\/\/kizunasync\.com\/"[^>]*>[\s\S]*?Need full offline support for Supabase\?[\s\S]*?Use KizunaSync for free[\s\S]*?<\/a>/)
assert.match(front, /aria-label="Pause background animation"/)
assert.match(front, /aria-label="Search nearby cafés"/)
assert.match(front, /href="\/examples\/places#map"/)
assert(file('examples/places.html').includes('id="map"'))
assert(file('index.html').includes('https://kizunasync.com/'))
assert.match(file('index.html'), /<a [^>]*(?:href="https:\/\/github\.com\/kizunasync\/kizunasearch"[^>]*class="sister"|class="sister"[^>]*href="https:\/\/github\.com\/kizunasync\/kizunasearch")/)
assert(file('index.html').includes('Star on GitHub'))
assert(file('index.html').includes('Wireless'))
const visible = file('index.html').replace(/<!--[\s\S]*?-->/g,'').replace(/<\/?mark>/g,'')
assert(visible.includes('Wireless Headphones'))
assert(file('index.html').includes('<mark>Headp</mark>'))
assert(file('index.html').includes('<mark>ones</mark>'))
for (const archive of ['cmdk','platforms','catalog','places']) {
  assert(file('downloads/kizunasearch-' + archive + '.zip').startsWith('PK'))
}
for (const slug of ['index','guide','examples/platforms']) {
  const html = file(slug + '.html')
  for (const platform of platforms) {
    assert(html.includes('data-framework="' + platform.id + '"'), slug + ' is missing ' + platform.label)
  }
  assert.match(html, /<button [^>]*(?:aria-selected="true"[^>]*data-client="sdk"|data-client="sdk"[^>]*aria-selected="true")/, slug + ' should open with the KizunaSearch SDK example')
  if (slug === 'index') continue
  const md = file(slug + '.md')
  const web = platforms.filter(item => ['jsx', 'js', 'ts', 'vue', 'svelte'].includes(item.lang))
  assert.equal(md.split("from 'kizunasearch'").length - 1, web.length, slug)
  for (const label of ['KizunaSearch SDK', 'Supabase RPC']) {
    assert.equal(md.split('**' + label + '**\n\n```').length - 1, platforms.length, slug + ' ' + label)
  }
  assert.doesNotMatch(md, /<PlatformExamples|from ['"]\.\.?\//)
  for (const platform of platforms) assert(md.includes('**' + platform.label + '**'), platform.label)
}
for (const { id } of platforms) {
  const raw = file('clients/' + id + '.md')
  const page = file('clients/' + id + '.html')
  for (const [key, label] of [['sdk', 'KizunaSearch SDK'], ['supabase', 'Supabase RPC']]) {
    assert.equal(raw.split('**' + label + '**\n\n```').length - 1, 2, id + ' ' + label)
    assert(page.includes('data-client="' + key + '"'), id + ' client tab ' + key)
  }
  assert(raw.includes('**Initialize Supabase in '), id + ' is missing initialization')
  assert(page.includes('Initialize Supabase'), id + ' setup is not rendered')
  assert.doesNotMatch(raw, /from ['"]\.\.?\//, id)
}
for (const guide of ['clients/react', 'clients/vue', 'clients/vanilla', 'clients/typescript', 'clients/expo', 'clients/svelte', 'sdk/javascript', 'reference/cli']) {
  const text = file(guide + '.md')
  for (const command of ['npm install', 'pnpm add', 'yarn add', 'bun add']) {
    assert(text.includes('\n' + command + ' kizunasearch\n'), guide + ' ' + command)
  }
}
const demo = file('demos/cmdk.html')
assert(file('sitemap.xml').includes('<loc>' + origin + '/demos/cmdk</loc>'))
assert(demo.includes('rel="canonical" href="' + origin + '/demos/cmdk"'))
assert(demo.includes('property="og:image" content="' + origin + '/cmdk.png"'))
assert.match(demo, /<noscript>[\s\S]+Find command/)
assert.doesNotMatch(demo, /noindex|\{\{\w+\}\}|Prototype Headphones|Unreleased/)
assert.equal((demo.match(/class="product-label"/g) ?? []).length, 128)
const demoMetadata = JSON.parse(demo.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1] ?? '{}')
const application = demoMetadata['@graph']?.find(node => node['@type'] === 'WebApplication')
assert.equal(application?.url, origin + '/demos/cmdk')
const studio = file('studio.html')
assert(studio.includes('class="studio-fallback"'))
assert.match(studio, /<footer class="privacy"[^>]*>.*href="\/privacy".*href="\/terms".*<\/footer>/)
const contactCounts = new Map([['index.html', 1], ['privacy.html', 2], ['terms.html', 1]])
const packageName = 'kizunasearch@' + index.version
const pinnedExamples = new Map([
  ['agents/mcp.html', packageName],
  ['reference/cli.html', 'npx ' + packageName + ' --version'],
])
for (const path of list.filter(path => path.endsWith('.html'))) {
  const text = file(path)
  const expected = contactCounts.get(path) ?? 0
  assert.equal(text.match(/href="mailto:team@smartsquad\.io"/g)?.length ?? 0, expected, path)
  assert.equal(text.match(/<!--email_off--><a href="mailto:team@smartsquad\.io"/g)?.length ?? 0, expected, path)
  const command = pinnedExamples.get(path)
  if (command) assert(text.includes('<code><!--email_off-->' + command + '<!--/email_off--></code>'), path)
  const exceptions = expected + Number(Boolean(command))
  assert.equal(text.match(/<!--email_off-->/g)?.length ?? 0, exceptions, path)
  assert.equal(text.match(/<!--\/email_off-->/g)?.length ?? 0, exceptions, path)
}
const zip = name => dist + 'downloads/kizunasearch-' + name + '.zip'
const entries = name => execFileSync('unzip', ['-Z1', zip(name)], { encoding: 'utf8' }).trim().split('\n')
assert.deepEqual(entries('skill').toSorted(), legacy.files.toSorted())
for (const path of legacy.files) {
  const copy = execFileSync('unzip', ['-p', zip('skill'), path], { encoding: 'utf8' })
  assert.equal(copy, file(publicSkill + '/' + path), path)
}
for (const name of ['cmdk', 'platforms', 'catalog', 'places']) {
  assert(!entries(name).some(f => /(^|\/)(?:vendor|node_modules)\/|\.tgz$/.test(f)), name)
}
const setupFiles = entries('platforms').filter(f => f.startsWith('setup/'))
for (const { id } of platforms) assert(setupFiles.some(f => f.startsWith('setup/' + id + '/')), id)
for (const manifest of ['package.json', 'package-lock.json']) {
  const text = execFileSync('unzip', ['-p', zip('cmdk'), manifest], { encoding: 'utf8' })
  assert.doesNotMatch(text, /file:|link:|\.\.\/sdks\//, manifest)
}
assert(file('search/matching.html').includes('<mark>Wi</mark>reless <mark>Spe</mark>a<mark>ker</mark>'))
console.log(index.pages.length + ' public pages, crawl files, catalog, download and KizunaSync link verified.')
