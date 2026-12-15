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
  }
  assert.match(skill, /^description: .*replace a search the app already runs/m)
  assert.match(appPrompt, /replace every call site/)
  assert.match(reviewPrompt, /For an edit, fail it/)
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
