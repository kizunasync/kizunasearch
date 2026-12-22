import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { appPrompt, reviewPrompt, setupPrompt } from '../shared/prompts.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const heading = /^## Replace a search the app already runs$/m
const link = '](/agents/start#replace-a-search-the-app-already-runs)'

test('every planning entry point rejects an inventory with an unhandled field', () => {
  const start = read('../site/agents/start.md')
  const skill = read('../../skills/kizunasearch/SKILL.md')
  assert.match(start, heading)
  assert.match(skill, heading)
  for (const [name, text] of Object.entries({ start, skill, setupPrompt, reviewPrompt })) {
    assert.match(text, /selected (?:or|nor) excluded in writing/, name)
  }
  for (const [name, text] of Object.entries({ start, skill, setupPrompt })) {
    assert.match(text, /more than 16 columns/, name)
    assert.match(text, /source code/, name)
  }
  assert.match(read('../site/agents/verification.md'), /written exclusion that names its file and reason/)
  assert.doesNotMatch(setupPrompt, /Suggest which columns|Find the app’s search UI/)
})

test('agent guides that check field names link to the inventory step', () => {
  for (const page of ['agents/mcp', 'agents/api', 'agents/prompts']) {
    assert.ok(read('../site/' + page + '.md').includes(link), page)
  }
  assert.ok(read('../site/agents/start.md').includes('](#replace-a-search-the-app-already-runs)'))
})

test('the generated setup reference keeps the exclusion rule from its source page', () => {
  const rule = 'let the owner decide. Leaving it out without a note changes what that screen can find.'
  assert.ok(read('../site/setup/schema.md').includes(rule))
  assert.ok(read('../../skills/kizunasearch/references/setup.md').includes(rule))
})

test('replacement, edit and switch guidance reaches every agent entry point', () => {
  const start = read('../site/agents/start.md')
  const skill = read('../../skills/kizunasearch/SKILL.md')
  const lifecycle = read('../site/setup/lifecycle.md')
  const verification = read('../site/agents/verification.md')
  for (const [name, text] of Object.entries({ start, skill, setupPrompt })) {
    assert.match(text, /sort/, name)
    assert.match(text, /facets/, name)
    assert.match(text, /query option has no equivalent/, name)
  }
  for (const [name, text] of Object.entries({ start, skill })) {
    assert.match(text, /code that fills the old index/, name)
    assert.match(text, /joined from another table/, name)
    assert.match(text, /old engine, its keys and its sync job/, name)
  }
  for (const [name, text] of Object.entries({ start, skill, lifecycle, verification })) {
    assert.match(text, /diff\.unindexed/, name)
    assert.match(text, /diff\.removed/, name)
    assert.match(text, /diff\.returnAdded/, name)
    assert.match(text, /diff\.returnRemoved/, name)
  }
  assert.match(skill, /^description: .*replace a search the app already runs/m)
  assert.match(appPrompt, /replace every call site/)
  assert.match(reviewPrompt, /For an edit, fail it/)
  for (const text of [setupPrompt, reviewPrompt]) assert.match(text, /diff\.returnRemoved/)
  assert.match(verification, /call sites that still use the old engine/)
  for (const [name, text] of Object.entries({ start, skill })) {
    assert.match(text, /Ask the owner before you leave any collection on the old engine/, name)
    assert.match(text, /stays on the old engine, with its fields and the problems that block it/, name)
    assert.match(text, /the search function can’t join/, name)
    assert.match(text, /has no offset or page number/, name)
    assert.match(text, /can’t replace a row policy/, name)
    assert.match(text, /ame each disagreement in the report/, name)
  }
  assert.match(skill, /name each screen that calls the function/)
  assert.match(skill, /never leave out a collection because the request didn’t name it/)
  assert.match(setupPrompt, /including collections my request doesn't name/)
})

test('the skill and its references name the CLI version they describe', () => {
  const { version } = JSON.parse(read('../../packages/cli/package.json'))
  assert.ok(read('../../skills/kizunasearch/SKILL.md').includes('The references below describe ' + version + '.'))
  for (const name of ['setup', 'search', 'geo-and-ai', 'diagnostics']) {
    assert.ok(read('../../skills/kizunasearch/references/' + name + '.md').includes('\nKizunaSearch ' + version + '\n'), name)
  }
  assert.ok(read('../../skills/kizunasearch/references/setup.md').includes('`--return` works the same way'))
})

test('replacement guidance mirrors the old query fields and maps its matching settings', () => {
  const start = read('../site/agents/start.md')
  const skill = read('../../skills/kizunasearch/SKILL.md')
  for (const [name, text] of Object.entries({ start, skill, setupPrompt, reviewPrompt })) {
    assert.match(text, /helper (?:column|field) that joins several columns/, name)
  }
  for (const [name, text] of Object.entries({ start, skill, setupPrompt })) {
    assert.match(text, /query_by/, name)
  }
  assert.match(start, /^## Map Typesense parameters$/m)
  for (const key of ['drop_tokens_threshold', 'num_typos', 'prefix', 'infix', 'filter_by', 'sort_by', 'per_page', 'pinned_hits']) {
    assert.ok(start.includes('`' + key + '`'), key)
  }
  const setup = read('../../skills/kizunasearch/references/setup.md')
  const search = read('../../skills/kizunasearch/references/search.md')
  assert.ok(setup.includes('\n## Map Typesense parameters\n'))
  assert.ok(setup.includes('\n## Upgrade an earlier installation\n'))
  for (const heading of ['How your function matches', 'Choose how many words must match', 'Read the words a hit missed',
    'Choose the fields to search', 'Require literal words', 'How results are ordered']) {
    assert.ok(search.includes('\n## ' + heading + '\n'), heading)
  }
  assert.match(read('../../skills/kizunasearch/references/diagnostics.md'), /^## Search from a terminal$/m)
  assert.match(read('../site/agents/verification.md'), /lists the others in `missing`/)
})

test('agent instructions ask the owner to star and follow once, and the manual keeps both asks', () => {
  const start = read('../site/agents/start.md')
  const skill = read('../../skills/kizunasearch/SKILL.md')
  assert.equal(read('../../packages/cli/SKILL.md'), skill)
  const urls = [
    /https:\/\/github\.com\/kizunasync\/kizunasearch(?!-swift)/g,
    /https:\/\/github\.com\/kizunasync\/kizunasearch-swift/g,
    /https:\/\/github\.com\/kizunasync\/kizunasync(?!-swift)/g,
    /https:\/\/github\.com\/kizunasync\/kizunasync-swift/g,
    /https:\/\/x\.com\/kizunasyncteam/g,
    /https:\/\/x\.com\/smartsquadsrl/g,
    /https:\/\/x\.com\/massimodeluisa/g,
  ]
  for (const [name, text] of Object.entries({ start, skill, setupPrompt, reviewPrompt, appPrompt })) {
    for (const url of urls) assert.equal([...text.matchAll(url)].length, 1, name + ' ' + url)
  }
  for (const [name, text] of Object.entries({ start, skill })) {
    assert.match(text, /Do not star or follow on their behalf/, name)
  }
  for (const [name, text] of Object.entries({ setupPrompt, reviewPrompt, appPrompt })) {
    assert.match(text, /Do not star or follow for me/, name)
  }
  const manual = JSON.parse(read('../../packages/cli/manual.json'))
  const page = manual.find(item => item.slug === 'agents/start').markdown
  assert.ok(page.includes('Do not star or follow on their behalf'))
  assert.ok(page.includes('Do not star or follow for me'))
})
