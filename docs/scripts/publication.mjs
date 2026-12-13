import { setTimeout as delay } from 'node:timers/promises'

/**
 * The CDN can switch individual paths at different times. Compare the hashed
 * bundle names because the edge may rewrite email links in the rendered HTML.
 */
function pageMatcher(html, path) {
  const bundle = html.match(/src="(\/assets\/app\.[\w-]+\.js)"/)?.[1]
  const page = html.match(/href="(\/assets\/[\w-]+\.md\.[\w-]+\.lean\.js)"/)?.[1]
  if (!bundle || !page) throw Error('Missing built assets on ' + path)
  const commands = Array.from(html.matchAll(/<code><!--email_off-->([^<]+)<!--\/email_off--><\/code>/g), match => match[1])
  return body => body.includes(bundle) && body.includes(page) && commands.every(command => body.includes(command))
}

function catalogMatcher(html) {
  const catalog = html.match(/<main>[\s\S]+?<\/main>/)?.[0]
  if (!catalog?.includes('class="product-label"')) throw Error('Missing built product catalog')
  return body => body.includes(catalog)
}

export async function publishedPages(readBuiltFile, fetchText, {
  timeout = 120000, now = Date.now, pause = delay,
} = {}) {
  const index = readBuiltFile('docs/index.json')
  const skill = readBuiltFile('.well-known/agent-skills/index.json')
  const checks = new Map([
    ['/docs/index.json', body => body === index],
    ['/.well-known/agent-skills/index.json', body => body === skill],
    ...['', 'compare', 'faq', 'studio', 'privacy', 'terms', 'agents/mcp', 'reference/cli'].map(slug => [
      '/' + slug, pageMatcher(readBuiltFile((slug || 'index') + '.html'), '/' + slug),
    ]),
    ['/demos/cmdk', catalogMatcher(readBuiltFile('demos/cmdk.html'))],
  ])
  const deadline = now() + timeout
  for (;;) {
    const responses = new Map()
    const pending = await Promise.all([...checks].map(async ([path, matches]) => {
      try {
        const body = await fetchText(path)
        if (!matches(body)) return path
        responses.set(path, body)
      } catch (error) {
        return path + ' (' + error.message + ')'
      }
    }))
    const missing = pending.filter(Boolean)
    if (!missing.length) return responses
    const remaining = deadline - now()
    if (remaining <= 0) throw Error('Production still differs from the build at ' + missing.join(', '))
    await pause(Math.min(remaining, 3000))
  }
}
