// Match the VitePress outline, including its rounding allowance and short final sections.
export function sectionAt(sections, scrollTop, remaining) {
  if (scrollTop < 1 || !sections.length) return ''
  if (remaining <= 1) return sections.at(-1).id
  return sections.findLast(({ top, margin }) => top <= margin + 4)?.id ?? ''
}

function fragmentTarget() {
  if (!location.hash) return null
  try {
    return document.getElementById(decodeURIComponent(location.hash.slice(1)))
  } catch {
    return null
  }
}

export function replaceSection(id) {
  if (location.hash.slice(1) === id) return
  // Leave fragments owned by other features, such as an authentication redirect, intact.
  if (location.hash && !fragmentTarget()) return
  const url = new URL(location.href)
  url.hash = id
  if (url.hash !== location.hash) history.replaceState(history.state, '', url)
}

function scrollMargin(element) {
  return parseFloat(getComputedStyle(element).scrollMarginTop) || 0
}

export function trackSections(root, { initial = true } = {}) {
  const path = location.pathname
  const selector = root.id === 'main'
    ? 'section[id]:not(#playground), #faq'
    : 'h2[id], h3[id], #map, #catalog'
  let sections = [...root.querySelectorAll(selector)]
  const events = new AbortController()
  const { signal } = events
  let frame
  let timer
  let landingHash = ''
  let settledY

  function update() {
    frame = undefined
    if (location.pathname !== path || !root.isConnected) return
    const target = fragmentTarget()
    const answer = target?.closest('.faq-card[open]')
    if (answer) {
      const { top, bottom } = answer.getBoundingClientRect()
      if (top < innerHeight && bottom > scrollMargin(target)) return
    }
    const positions = sections.map(el => ({
      id: el.id,
      top: el.getBoundingClientRect().top,
      margin: scrollMargin(el),
    }))
    const remaining = document.documentElement.scrollHeight - innerHeight - scrollY
    replaceSection(sectionAt(positions, scrollY, remaining))
  }

  function resume() {
    clearTimeout(timer)
    landingHash = ''
    settledY = undefined
  }

  function onScroll() {
    if (settledY !== undefined && scrollY !== settledY) resume()
    if (landingHash) {
      // A lazy example can add the requested target after the first layout.
      if (!fragmentTarget()) return
      clearTimeout(timer)
      timer = setTimeout(() => { settledY = scrollY }, 150)
    } else {
      frame ??= requestAnimationFrame(update)
    }
  }

  function alignLanding() {
    if (!landingHash || location.pathname !== path || location.hash !== landingHash) return
    const target = fragmentTarget()
    if (!target || !root.contains(target)) return
    target.scrollIntoView({ block: 'start', behavior: 'instant' })
    if (settledY !== undefined) settledY = scrollY
  }

  // Browsers can restore the old offset after pageshow or a quick Back and Forward.
  function alignAfterRestore() {
    if (!landingHash) return
    clearTimeout(timer)
    settledY = undefined
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      frame = undefined
      alignLanding()
      onScroll()
    })
  }

  function navigate(event) {
    cancelAnimationFrame(frame)
    frame = undefined
    resume()
    if (location.hash === '#keep-drafts-out-of-search' && root.querySelector('#apply-a-fixed-filter')) {
      history.replaceState(history.state, '', '#apply-a-fixed-filter')
    }
    landingHash = location.hash
    if (!landingHash) return
    if (event?.type === 'hashchange' && !history.state?.scrollPosition) alignAfterRestore()
    else onScroll()
  }

  function onResize() {
    // A client-side navigation can mount the demos after the document shell.
    sections = [...root.querySelectorAll(selector)]
    // Late search results can shift a heading long after the initial jump settles.
    if (initial || !history.state?.scrollPosition) alignLanding()
    onScroll()
  }

  navigate()
  const observer = new ResizeObserver(onResize)
  observer.observe(root)
  if (initial && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    window.addEventListener('pageshow', alignAfterRestore, { once: true, signal })
  }
  window.addEventListener('scroll', onScroll, { passive: true, signal })
  window.addEventListener('hashchange', navigate, { signal })
  window.addEventListener('popstate', navigate, { signal })
  window.addEventListener('resize', onScroll, { signal })
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(event, resume, { passive: true, signal })
  }
  return () => {
    events.abort()
    observer.disconnect()
    cancelAnimationFrame(frame)
    resume()
  }
}
