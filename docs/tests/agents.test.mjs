import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { reviewPrompt, setupPrompt } from '../shared/prompts.mjs'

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
