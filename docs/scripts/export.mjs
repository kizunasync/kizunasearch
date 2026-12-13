import catalog from '../generated/products.mjs'
import examples from '../generated/platforms.mjs'
import { manualPage } from './platforms.mjs'
import { execFileSync } from 'node:child_process'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'
import { version } from '../generated/release.mjs'
import { origin, pages } from '../navigation.mjs'
import { publicContactLinks } from '../shared/organization.mjs'

const dist = '.vitepress/dist/'
const entries = []
const markdown = []
const menu = [
  '# KizunaSearch',
  '- [Agent skill](' + origin + '/.well-known/skills/kizunasearch/SKILL.md)',
  '> Add PGroonga search to an existing Supabase table with Studio or the CLI. Call the generated function with your Supabase client or the optional KizunaSearch SDK.',
  '- [Complete Markdown](' + origin + '/llms-full.txt)\n- [Documentation index](' + origin + '/docs/index.json)'
]

async function save(path, content) {
  await mkdir(dirname(dist + path), { recursive: true })
  await writeFile(dist + path, content.trimEnd() + '\n')
}

async function publishSkill() {
  const url = '/downloads/kizunasearch-skill.zip'
  const zip = dist + url.slice(1)
  const digest = 'sha256:' + createHash('sha256').update(await readFile(zip)).digest('hex')
  const files = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n')
  const name = 'kizunasearch'
  let description
  for (const path of files) {
    if (!/^(SKILL|references\/[a-z-]+)\.md$/.test(path)) throw Error('Unexpected skill file ' + path)
    const source = execFileSync('unzip', ['-p', zip, path], { encoding: 'utf8' })
    if (path === 'SKILL.md') description = source.match(/^description: (.+)$/m)?.[1]
    await save('.well-known/skills/' + name + '/' + path, source)
  }
  if (!description) throw Error('The skill needs a description')
  await save('.well-known/agent-skills/index.json', JSON.stringify({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [{ name, description, type: 'archive', url, digest }],
  }, null, 2))
  await save('.well-known/skills/index.json', JSON.stringify({
    skills: [{ name, description, files }],
  }, null, 2))
}

await publishSkill()

for (const { slug, section } of pages) {
  const raw = await readFile('site/' + slug + '.md', 'utf8')
  const html = await readFile(dist + slug + '.html', 'utf8')
  const accessible = publicContactLinks(slug, html)
  if (accessible !== html) await save(slug + '.html', accessible)
  const url = origin + '/' + (slug === 'index' ? '' : slug)
  const source = origin + '/' + slug + '.md'
  const status = 'alpha'
  const doc = manualPage(raw, { ...examples, catalog }, slug).replaceAll('](/', '](' + origin + '/')
  const title = doc.match(/^# (.+)$/m)[1]
  const headings = [...doc.matchAll(/^#{2,3} (.+)$/gm)]
  const anchors = [...html.matchAll(/<h[23] id="([^"]+)"/g)]
  if (anchors.length !== headings.length) throw Error('Heading mismatch on ' + slug)
  const sections = headings.map((h, i) => ({ title: h[1], url: url + '#' + anchors[i][1] }))
  const sha256 = createHash('sha256').update(doc).digest('hex')
  await save(slug + '.md', doc)
  if (entries.at(-1)?.section !== section) menu.push('## ' + section)
  menu.push('- [' + title + '](' + source + ')')
  entries.push({ id: slug, status, section, title, url, source, sha256, sections })
  markdown.push(doc.trim())
}

await save('docs/index.json', JSON.stringify({ version, pages: entries }, null, 2))
await save('llms.txt', menu.join('\n\n').replaceAll('\n\n- [', '\n- ['))
await save('llms-full.txt', markdown.join('\n\n---\n\n'))
