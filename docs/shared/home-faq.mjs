import { readFileSync } from 'node:fs'

const featured = [
  'do-i-need-another-search-server',
  'how-do-i-add-this-to-an-app-that-already-uses-supabase',
  'what-keeps-one-customer-s-results-out-of-another-customer-s-search',
  'where-does-my-data-go',
  'can-i-try-the-interface-before-connecting',
  'can-an-agent-configure-search',
]

function inlineParts(text) {
  const tokens = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g
  return text.split(tokens).filter(Boolean).map(token => {
    const link = token.match(/^\[([^\]]+)\]\((\/[^)]+)\)$/)
    if (link) return { text: link[1], href: link[2] }
    if (token.startsWith('**')) return { text: token.slice(2, -2), tag: 'strong' }
    if (token.startsWith('`')) return { text: token.slice(1, -1), tag: 'code' }
    return { text: token }
  })
}

function readQuestions() {
  const source = readFileSync(new URL('../site/faq.md', import.meta.url), 'utf8')
  const entries = new Map()
  for (const section of source.split(/^## /m).slice(1)) {
    for (const block of section.split(/^### /m).slice(1)) {
      const [question, ...lines] = block.trim().split('\n')
      const id = question.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
      const answer = lines.join('\n').trim()
      if (!answer || entries.has(id)) throw Error('Check FAQ entry ' + id)
      entries.set(id, { id, question, answer })
    }
  }
  return entries
}

const entries = readQuestions()
const selected = featured.map(id => {
  const item = entries.get(id)
  if (!item) throw Error('Missing homepage FAQ question ' + id)
  return item
})

export const homeFaq = selected.map(({ id, question, answer }) => ({
  id, question, parts: inlineParts(answer),
}))

export const homeFaqMarkdown = [
  '[Check the complete comparison](/compare) for recorded queries and a feature comparison of indexed search and custom matching.',
  '## FAQ',
  ...selected.map(({ question, answer }) => '### ' + question + '\n\n' + answer),
  '[Read the full FAQ](/faq)',
].join('\n\n')
