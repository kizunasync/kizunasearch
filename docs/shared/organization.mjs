export const organization = {
  '@type': 'Organization', '@id': 'https://smartsquad.io/#organization',
  name: 'Smart Squad', legalName: 'Smart Squad Srl', url: 'https://smartsquad.io/',
  email: 'team@smartsquad.io',
  logo: 'https://smartsquad.io/api/media/file/sq-logo-squared.svg',
  sameAs: ['https://www.linkedin.com/company/smartsquadsrl', 'https://github.com/smartsquad', 'https://x.com/smartsquadsrl'],
}

/** Cloudflare's default email links require JavaScript. These notices need a usable public contact without it. */
export function publicContactLinks(slug, html) {
  if (slug !== 'privacy' && slug !== 'terms') return html
  return html.replace(/<a href="mailto:([^"]+)"[^>]*>([^<]+)<\/a>(?!<!--\/email_off-->)/g, (link, address, label) => {
    if (address !== organization.email || label !== address) return link
    return '<!--email_off-->' + link + '<!--/email_off-->'
  })
}
