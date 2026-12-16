import { readFileSync } from 'node:fs'
import { homeFaqMarkdown } from '../shared/home-faq.mjs'
import { productDescription } from '../navigation.mjs'
import { sdkNotice } from '../shared/availability.mjs'
import { comparisonMarkdown, featuresMarkdown, tuningMarkdown } from '../shared/comparison.mjs'
import { setupPrompt, reviewPrompt, appPrompt } from '../shared/prompts.mjs'

const prompts = { setup: setupPrompt, review: reviewPrompt, app: appPrompt }

function initialization({ setup }) {
  return [
    '**Initialize Supabase in ' + setup.file + '**',
    setup.note,
    '```' + setup.lang + '\n' + setup.source + '\n```',
  ].join('\n\n')
}

function markdown(items, platform) {
  const examples = platform ? items.filter(item => item.id === platform) : items
  if (!examples.length) throw Error('Unknown platform ' + platform)
  return examples.map(({ id, label, code, native, lang, setup }) => [
    '**' + label + '**',
    initialization({ setup }),
    ...(sdkNotice(id) ? [sdkNotice(id)] : []),
    '**KizunaSearch SDK**',
    '```' + lang + '\n' + code + '\n```',
    '**Supabase RPC**',
    '```' + lang + '\n' + native + '\n```',
  ].join('\n\n')).join('\n\n')
}

export function expandPlatforms(text, { quick, full, catalog }) {
  return text
    .replace(/<ClientSetup(?: platform="(\w+)")? \/>/g,
      (_, id = 'vanilla') => initialization(quick.find(item => item.id === id)))
    .replaceAll('<SearchComparison />', () => comparisonMarkdown())
    .replaceAll('<SearchComparison features-only />', () => featuresMarkdown())
    .replaceAll('<SearchComparison settings-only />', () => tuningMarkdown())
    .replaceAll('<PlacesDemo />', '[Open the interactive café map](/examples/places)')
    .replaceAll('<CatalogList />', () => [
      '| Product | Brand |',
      '| --- | --- |',
      ...catalog.map(row => '| ' + row.name + ' | ' + row.brand + ' |'),
    ].join('\n'))
    .replaceAll('<CommandPreview />', '[Try the React command palette](/demos/cmdk)\n\n![Four matching audio products](/cmdk.png)')
    .replaceAll('<ProductDemo />', '[Open the interactive product catalog](/examples/playground)')
    .replaceAll('<SearchFlow />', 'Your app sends the query through Supabase RPC. Postgres searches the index and applies the caller’s row policies before returning visible matches.')
    .replace(/<DocImage src="([^"]+)" alt="([^"]+)" \/>/g, '![$2]($1)')
    .replace(/<AgentPrompt(?: kind="(setup|review|app)")? \/>/g,
      (_, kind = 'setup') => '```text\n' + prompts[kind] + '\n```')
    .replace(/<PlatformExamples( full)?(?: platform="(\w+)")? \/>/g,
      (_, complete, id) => markdown(complete ? full : quick, id))
}

export function manualPage(raw, examples, slug) {
  const source = raw.replace(/<!--@include: \.\.\/\.\.\/shared\/(client-search|supabase-install)\.md-->/g,
    (_, name) => readFileSync(new URL('../shared/' + name + '.md', import.meta.url), 'utf8').trimEnd())
  const body = expandPlatforms(source, examples)
    .replace(/^---\n[\s\S]*?\n---\n+/, '')
    .replace(/^::: code-group\s*$/gm, '')
    .replace(/^```(\w+) \[([^\]]+)\]$/gm, '**$2**\n\n```$1')
    .replace(/^::: \w+ (.+)$/gm, '> **$1**')
    .replace(/^:::$/gm, '')
  if (slug === 'index') {
    return ['# KizunaSearch', productDescription, body.trimEnd(), homeFaqMarkdown].filter(Boolean).join('\n\n') + '\n'
  }
  return body.trimEnd() + '\n'
}
