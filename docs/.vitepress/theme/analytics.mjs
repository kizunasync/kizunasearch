import { origin, pages } from '../../navigation.mjs'

const key = 'kizunasearch:analytics:v1'
const temporaryDeclines = new WeakSet()
const expiry = 180 * 24 * 60 * 60
const container = 'GTM-W2QCD4RM'
const measurement = 'G-TS25NJHNXS'
/**
 * EU, EEA (Iceland, Liechtenstein, Norway), the UK and Switzerland.
 * A Europe/ prefix is not enough, and a missing Intl stays outside.
 */
const consentZones = new Set([
  'Africa/Ceuta',
  'America/Cayenne',
  'America/Guadeloupe',
  'America/Marigot',
  'America/Martinique',
  'Asia/Nicosia',
  'Atlantic/Azores',
  'Atlantic/Canary',
  'Atlantic/Madeira',
  'Atlantic/Reykjavik',
  'Europe/Amsterdam',
  'Europe/Athens',
  'Europe/Berlin',
  'Europe/Bratislava',
  'Europe/Brussels',
  'Europe/Bucharest',
  'Europe/Budapest',
  'Europe/Busingen',
  'Europe/Copenhagen',
  'Europe/Dublin',
  'Europe/Helsinki',
  'Europe/Lisbon',
  'Europe/Ljubljana',
  'Europe/London',
  'Europe/Luxembourg',
  'Europe/Madrid',
  'Europe/Malta',
  'Europe/Mariehamn',
  'Europe/Oslo',
  'Europe/Paris',
  'Europe/Prague',
  'Europe/Riga',
  'Europe/Rome',
  'Europe/Sofia',
  'Europe/Stockholm',
  'Europe/Tallinn',
  'Europe/Vaduz',
  'Europe/Vienna',
  'Europe/Vilnius',
  'Europe/Warsaw',
  'Europe/Zagreb',
  'Europe/Zurich',
  'Indian/Mayotte',
  'Indian/Reunion',
])
const publicPaths = new Set(pages
  .filter(({ slug }) => slug !== 'studio' && !slug.startsWith('examples/'))
  .map(({ slug }) => slug === 'index' ? '/' : '/' + slug))

export function publicPage(url) {
  return url.origin === origin && publicPaths.has(url.pathname) && !url.search &&
    (!url.hash || /^#[a-z0-9-]+$/i.test(url.hash))
}

function storedChoice(browser) {
  try {
    const value = browser.localStorage.getItem(key)
    if (value === null) return null
    const saved = JSON.parse(value)
    if (typeof saved?.accepted !== 'boolean' || !Number.isSafeInteger(saved.until)) return undefined
    const remaining = saved.until - Date.now()
    if (remaining <= 0) return null
    if (remaining <= expiry * 1000) return saved.accepted
  } catch {}
  // A failed read can hide a saved decline. Only a missing or expired choice uses the default.
  return undefined
}

export function readChoice(browser) {
  return temporaryDeclines.has(browser) ? false : storedChoice(browser)
}

export function saveChoice(browser, accepted) {
  try {
    const until = Date.now() + expiry * 1000
    browser.localStorage.setItem(key, JSON.stringify({ accepted, until }))
    if (storedChoice(browser) === accepted) {
      temporaryDeclines.delete(browser)
      return true
    }
  } catch {}
  // A read-only store can still contain an older grant.
  if (!accepted) temporaryDeclines.add(browser)
  return false
}

export function privacySignal(browser) {
  return Boolean(browser.navigator.globalPrivacyControl) || browser.navigator.doNotTrack === '1'
}

export function analyticsAllowed(browser) {
  return publicPage(browser.location) && !privacySignal(browser)
}

export function consentRegion(browser) {
  try {
    const zone = browser.Intl.DateTimeFormat().resolvedOptions().timeZone
    return typeof zone === 'string' && consentZones.has(zone)
  } catch {
    return false
  }
}

export function promptForConsent(browser) {
  return consentRegion(browser) && analyticsAllowed(browser) && readChoice(browser) === null
}

export function grantChoice(browser) {
  if (privacySignal(browser)) return false
  return saveChoice(browser, true)
}

function tracking(browser) {
  if (!analyticsAllowed(browser)) return false
  const choice = readChoice(browser)
  return choice === true || (choice === null && !consentRegion(browser))
}

export function syncAnalytics(browser) {
  const { document, location } = browser
  const loaded = document.getElementById('ks-analytics')
  if (!tracking(browser)) {
    try {
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.trim().split('=')[0]
        if (/^ks_+ga(?:_[A-Za-z0-9]+)?$/.test(name)) {
          document.cookie = name + '=; Path=/; Max-Age=0; Secure; SameSite=Lax'
        }
      }
    } catch {
      // Some private browsing contexts block cookie reads as well as storage writes.
    }
    if (loaded) {
      browser['ga-disable-' + measurement] = true
      browser.gtag('consent', 'update', { analytics_storage: 'denied' })
      if (!temporaryDeclines.has(browser)) location.reload()
    }
    return
  }
  if (loaded) {
    if (browser['ga-disable-' + measurement]) location.reload()
    return
  }
  const layer = browser.dataLayer ??= []
  browser.gtag = function () { layer.push(arguments) }
  browser.gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: 'granted'
  })
  browser.gtag('set', {
    cookie_domain: 'none', cookie_prefix: 'ks', cookie_expires: expiry, cookie_update: false,
    allow_google_signals: false, allow_ad_personalization_signals: false,
    page_referrer: '', ads_data_redaction: true
  })
  layer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
  const tag = document.createElement('script')
  tag.id = 'ks-analytics'
  tag.async = true
  tag.referrerPolicy = 'no-referrer'
  tag.src = 'https://www.googletagmanager.com/gtm.js?id=' + container
  document.head.appendChild(tag)
}

export function isolatePrivatePages(router, browser) {
  function isolate(href) {
    const target = new URL(href, browser.location.href)
    if (!browser.document.getElementById('ks-analytics') || publicPage(target)) return
    if (target.origin === origin) browser.location.assign(target.href)
    return false
  }
  router.onBeforeRouteChange = isolate
  router.onBeforePageLoad = isolate
}
