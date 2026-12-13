export const origin = 'https://search.kizunasync.com'
export const productDescription = 'Supercharge your existing Supabase project with fast full-text search, fuzzy matching and geosearch powered by PGroonga and PostGIS.'

function group(text, pages, collapsed = false) {
  const items = pages.map(([slug, label]) => ({ text: label, link: '/' + slug }))
  return { text, items, collapsed }
}

export const sidebar = [
  group('Get started', [
    ['intro', 'What is KizunaSearch?'],
    ['guide', 'Add search to a table'],
    ['compare', 'Compare with Supabase search'],
    ['agents/start', 'Set up with an agent'],
    ['getting-started/how-it-works', 'How it works'],
    ['getting-started/requirements', 'Project requirements'],
    ['faq', 'FAQ'],
  ]),
  group('Configure search', [
    ['getting-started/existing-project', 'Connect with Studio'],
    ['setup/cli', 'Set up in the terminal'],
    ['setup/schema', 'Choose columns'],
    ['setup/permissions', 'Roles and row security'],
    ['setup/lifecycle', 'Edit or remove search'],
    ['setup/deployment', 'Deploy and recover'],
    ['setup/connected-changes', 'Connected deployments'],
    ['setup/connections', 'Account connections'],
  ]),
  group('Connect your app', [
    ['clients/overview', 'SDK or Supabase RPC?'],
    ['clients/react', 'React'],
    ['clients/vue', 'Vue'],
    ['clients/vanilla', 'Vanilla JavaScript'],
    ['clients/typescript', 'TypeScript'],
    ['clients/svelte', 'Svelte'],
    ['clients/expo', 'Expo and React Native'],
    ['clients/swift', 'Swift and SwiftUI'],
    ['clients/kotlin', 'Kotlin and Compose'],
    ['clients/dart', 'Flutter and Dart'],
    ['clients/python', 'Python'],
    ['clients/csharp', 'C# and .NET'],
  ]),
  group('Search features', [
    ['search/matching', 'Typos and prefixes'],
    ['search/highlights', 'Highlight matches'],
    ['search/ranking', 'Ranking and limits'],
    ['search/filters', 'Filters and visibility'],
    ['search/pages', 'Facets and pagination'],
    ['search/geo', 'Geosearch'],
    ['search/proximity', 'Word proximity'],
    ['search/hybrid', 'Vector and hybrid search'],
    ['search/embeddings', 'Generate embeddings'],
    ['search/refresh', 'Refresh and retry embeddings'],
    ['search/language', 'Natural language queries'],
  ]),
  group('Examples and recipes', [
    ['examples/playground', 'Product search'],
    ['examples/platforms', 'All client examples'],
    ['examples/cmdk', 'React command palette'],
    ['examples/places', 'Nearby cafés'],
    ['recipes/typeahead', 'Search as you type'],
    ['recipes/testing', 'Verify your search'],
  ]),
  group('For agents', [
    ['agents/prompts', 'Prompts for your project'],
    ['agents/terminal', 'CLI for agents and CI'],
    ['agents/mcp', 'MCP tools and resources'],
    ['agents/api', 'Local HTTP API'],
    ['agents/approved-change', 'Approve one change'],
    ['agents/documentation', 'Markdown and indexes'],
    ['agents/verification', 'Verification checklist'],
  ]),
  group('Reference', [
    ['reference/cli', 'CLI commands'],
    ['reference/rpc', 'Postgres functions'],
    ['sdk/javascript', 'JavaScript SDK'],
    ['reference/types', 'Searchable types'],
    ['setup/pgroonga', 'PGroonga indexes'],
    ['reference/compatibility', 'Compatibility'],
    ['reference/diagnostics', 'Diagnose an installation'],
    ['reference/troubleshooting', 'Troubleshooting'],
  ]),
  group('Site information', [
    ['privacy', 'Privacy and cookies'],
    ['terms', 'Terms of use'],
  ], true),
  group('Contributing', [
    ['contributing/development', 'Run the project'],
    ['contributing/catalog', 'Run the sample catalog'],
    ['reference/playground', 'Playground API'],
  ], true),
]

export const pages = [
  { slug: 'index', section: 'Playground', label: 'KizunaSearch' },
  { slug: 'studio', section: 'Get started', label: 'Studio' },
  ...sidebar.flatMap(group => group.items.map(item => ({
    section: group.text,
    label: item.text,
    slug: item.link.slice(1)
  })))
]
