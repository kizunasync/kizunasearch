import { organization } from '../shared/organization.mjs'
import { version } from '../generated/release.mjs'

const packageName = 'kizunasearch@' + version
const commands = new Set([packageName, 'npx ' + packageName + ' --version'])

/** Cloudflare can also mistake a pinned npm version for an address. Both examples must work before scripts load. */
const keepVisible = text => '<!--email_off-->' + text + '<!--/email_off-->'

export function publicHtml(slug, html) {
  const page = html.replace(/<code>([^<]+)<\/code>/g, (tag, text) =>
    commands.has(text) ? '<code>' + keepVisible(text) + '</code>' : tag,
  )
  if (!['index', 'privacy', 'terms'].includes(slug)) return page

  const expectedLabel = slug === 'index' ? 'Contact' : organization.email
  return page.replace(/<a href="mailto:([^"]+)"[^>]*>([^<]+)<\/a>(?!<!--\/email_off-->)/g, (link, address, label) => {
    if (address !== organization.email || label !== expectedLabel) return link
    return keepVisible(link)
  })
}
