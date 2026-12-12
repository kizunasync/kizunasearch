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
  return examples.map(({ label, code, native, lang, setup }) => [
    '**' + label + '**',
    initialization({ setup }),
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
  const body = expandPlatforms(raw, examples)
    .replace(/^---\n[\s\S]*?\n---\n+/, '')
    .replace(/^::: code-group\s*$/gm, '')
    .replace(/^```(\w+) \[([^\]]+)\]$/gm, '**$2**\n\n```$1')
    .replace(/^::: \w+ (.+)$/gm, '> **$1**')
    .replace(/^:::$/gm, '')
  return (slug === 'index' ? '# KizunaSearch\n\n' : '') + body.trimEnd() + '\n'
}
