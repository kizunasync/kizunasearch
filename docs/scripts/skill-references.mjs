import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const selections = {
  setup: ['Set up a table', {
    'getting-started/requirements': ['Check the table', 'Check the database'],
    'setup/schema': ['Map the columns', 'Decide what can leave the database'],
    'setup/permissions': ['Check three layers of access', 'Apply a fixed filter'],
    'agents/start': ['Map Typesense parameters'],
    'agents/approved-change': ['1. Save a preview', '2. Review the change', '3. Choose one deployment path', '4. Check what users can find'],
    'setup/lifecycle': ['Change what matches', 'Upgrade an earlier installation'],
  }],
  search: ['Query and rank results', {
    'reference/rpc': ['Arguments', 'Result fields'],
    'search/matching': ['Customize a table', 'Full tolerance', 'Override one request', 'What changes in the results', 'How your function matches', 'Typos', 'Choose how many words must match', 'Read the words a hit missed',
      'Choose the fields to search', 'Match partial words', 'Require literal words'],
    'search/highlights': ['Handle corrected spellings'],
    'search/ranking': ['How results are ordered', 'Give one column more weight'],
    'search/pages': ['Keep a page sequence consistent'],
  }],
  'geo-and-ai': ['Location, embeddings and natural language', {
    'search/geo': ['Filter by distance', 'Choose the order'],
    'search/hybrid': ['Combine two result lists'],
    'search/refresh': ['1. Reserve an empty column', '2. Pin the model'],
    'search/language': ['Request a suggestion', 'Let the user change the filters'],
  }],
  diagnostics: ['Diagnose a search', {
    'reference/diagnostics': ['Check a configuration before deployment', 'Inspect a running project'],
    'reference/troubleshooting': ['My table is missing', 'The migration stopped', 'The app cannot find the function',
      'Search returns an empty list', 'My app loses a result or a highlight', 'A private row appeared'],
    'reference/cli': ['Search from a terminal'],
  }],
}

function excerpt(manual, slug, heading) {
  const page = manual.find(entry => entry.slug === slug)
  const section = page?.markdown.split(/^## /m).find(text => text.startsWith(heading + '\n'))
  if (!section) throw Error('Missing skill source ' + slug + ' / ' + heading)
  return ('## ' + section.trim())
    .replace(/^!\[.*\]\(.*\)$/gm, '')
    .replace(/\]\(\/(?!\/)/g, '](https://search.kizunasync.com/')
    .replace(/\*\*(?:pnpm|bun|yarn)\*\*\s*```sh\n[\s\S]*?\n```/g, '')
    .replace(/\*\*npm\*\*\n+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
}

export function prepareSkill(manual, version, update = false) {
  const files = ['SKILL.md']
  const root = new URL('../../skills/kizunasearch/', import.meta.url)
  const cli = new URL('../../packages/cli/references/', import.meta.url)
  const guide = readFileSync(new URL('SKILL.md', root), 'utf8')
  if (update) mkdirSync(new URL('references/', root), { recursive: true })
  mkdirSync(cli, { recursive: true })
  for (const [name, [title, groups]] of Object.entries(selections)) {
    const filename = name + '.md'
    files.push('references/' + filename)
    if (!guide.includes('(references/' + filename + ')')) throw Error('Unlinked skill reference ' + name)
    const chapters = Object.entries(groups).flatMap(([slug, headings]) =>
      headings.map(heading => excerpt(manual, slug, heading)))
    const content = '# ' + title + '\n\nKizunaSearch ' + version + '\n\n' + chapters.join('\n\n') + '\n'
    const file = new URL('references/' + filename, root)
    if (update) writeFileSync(file, content)
    if (readFileSync(file, 'utf8') !== content) throw Error('Refresh the skill with npm --prefix docs run prepare:skill')
    writeFileSync(new URL(filename, cli), content)
  }
  return files
}

export function skillArchive(files, source, stage) {
  // Skill discovery caches the ZIP digest. Normalize checkout times and file modes.
  const zipEpoch = Date.UTC(1980, 0, 1) / 1000
  for (const name of files) {
    const file = join(stage, name)
    mkdirSync(dirname(file), { recursive: true })
    copyFileSync(join(source, name), file)
    chmodSync(file, 0o644)
    utimesSync(file, zipEpoch, zipEpoch)
  }
  return execFileSync('zip', ['-X', '-0', '-q', '-', ...files], {
    cwd: stage, env: { ...process.env, TZ: 'UTC' },
  })
}
