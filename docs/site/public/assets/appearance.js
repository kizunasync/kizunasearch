(() => {
  const root = document.documentElement
  const key = 'kizunasearch:appearance'
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const modes = ['system', 'light', 'dark']
  const labels = ['System', 'Light', 'Dark']
  let preference = 'system'

  function readPreference() {
    try {
      const value = localStorage.getItem(key) ?? localStorage.getItem('vitepress-theme-appearance')
      return modes.includes(value) ? value : 'system'
    } catch {
      return preference
    }
  }

  function apply(value) {
    preference = value
    const dark = value === 'dark' || (value === 'system' && system.matches)
    if (root.dataset.appearance && root.classList.contains('dark') !== dark) {
      root.classList.add('changing-appearance')
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('changing-appearance')))
    }
    root.classList.toggle('dark', dark)
    root.dataset.appearance = value
    window.dispatchEvent(new Event('kizuna:appearance'))
  }

  apply(readPreference())
  system.addEventListener('change', () => {
    if (preference === 'system') apply(preference)
  })
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(readPreference())
  })
  window.addEventListener('pageshow', event => {
    if (event.persisted) apply(readPreference())
  })

  const svg = path => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
  const icons = [
    svg('<rect x="2" y="3" width="20" height="14" rx="2.5"/><path d="M12 17v4M8 21h8"/>'),
    svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'),
    svg('<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14z"/>'),
  ]
  const check = svg('<path d="m5 12 4 4L19 6"/>')
  const template = document.createElement('template')
  template.innerHTML = `<style>
    :host { position: relative; font: 600 14px/1.35 Manrope, system-ui, sans-serif; color: var(--ks-text); }
    button { font: inherit; color: inherit; cursor: pointer; display: flex; align-items: center; gap: 10px;
      border: 0; border-radius: 8px; background: transparent; padding: 9px 10px; text-align: left; }
    button:focus-visible { outline: 2px solid var(--ks-focus); outline-offset: 2px; }
    button:hover, button:focus-visible { background: var(--ks-hover); }
    #mode { width: 36px; height: 36px; border: 1px solid var(--ks-border); justify-content: center;
      border-radius: 10px; padding: 0; color: var(--ks-muted); }
    #mode:hover, #mode[aria-expanded=true] { border-color: var(--ks-accent-line); color: var(--ks-link); background: var(--ks-tint-soft); }
    #options { position: absolute; inset: calc(100% + 9px) 0 auto auto; z-index: 20; width: 164px;
      padding: 6px; border-radius: 13px; border: 1px solid var(--ks-border); background: var(--ks-panel);
      box-shadow: 0 12px 36px var(--ks-shadow), 0 3px 8px var(--ks-shadow); }
    .caption { padding: 6px 10px 9px; font-size: 12px; color: var(--ks-muted); }
    #options button { width: 100%; }
    button svg:last-child:not(:only-child) { margin-left: auto; }
    button[aria-checked=false] svg:last-child { visibility: hidden; }
    button[aria-checked=true] { background: var(--ks-tint); color: var(--ks-link); }
    @media (prefers-reduced-motion:no-preference) {
      #options:not([hidden]) { animation: reveal .14s ease-out; }
      @keyframes reveal { from { opacity: 0; transform: translateY(-4px); } }
    }
  </style>
  <button id="mode" type="button" aria-haspopup="menu" aria-controls="options" aria-expanded="false"></button>
  <div id="options" role="menu" aria-label="Appearance" hidden>
    <div class="caption" aria-hidden="true">Appearance</div>
    ${labels.map((label, i) => `<button type="button" role="menuitemradio" tabindex="-1">${icons[i]}${label}${check}</button>`).join('')}
  </div>`

  class Appearance extends HTMLElement {
    constructor() {
      super()
      const shadow = this.attachShadow({ mode: 'open' })
      shadow.append(template.content.cloneNode(true))
      const mode = shadow.getElementById('mode')
      const options = shadow.getElementById('options')
      const items = Array.from(options.querySelectorAll('button'))
      this.render = () => {
        const selected = modes.indexOf(preference)
        mode.innerHTML = icons[selected]
        mode.title = 'Appearance · ' + labels[selected]
        mode.setAttribute('aria-label', 'Appearance, ' + labels[selected])
        items.forEach((item, i) => item.setAttribute('aria-checked', String(selected === i)))
      }
      const show = open => {
        options.hidden = !open
        mode.setAttribute('aria-expanded', String(open))
        if (open) items[modes.indexOf(preference)].focus()
      }
      const dismiss = () => {
        show(false)
        mode.focus()
      }
      this.outside = event => {
        if (!options.hidden && !event.composedPath().includes(this)) show(false)
      }
      mode.onclick = () => show(options.hidden)
      items.forEach((item, i) => {
        item.onclick = () => {
          try { localStorage.setItem(key, modes[i]) } catch {}
          apply(modes[i])
          dismiss()
        }
      })
      shadow.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !options.hidden) {
          event.stopPropagation()
          dismiss()
          return
        }
        const index = items.indexOf(shadow.activeElement)
        const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }
        if (!Object.hasOwn(moves, event.key)) return
        event.preventDefault()
        if (options.hidden) show(true)
        else items[(moves[event.key] + items.length) % items.length].focus()
      })
      this.close = () => show(false)
    }

    connectedCallback() {
      this.render()
      window.addEventListener('kizuna:appearance', this.render)
      document.addEventListener('pointerdown', this.outside, true)
      document.addEventListener('focusin', this.outside, true)
    }

    disconnectedCallback() {
      this.close()
      window.removeEventListener('kizuna:appearance', this.render)
      document.removeEventListener('pointerdown', this.outside, true)
      document.removeEventListener('focusin', this.outside, true)
    }
  }
  customElements.define('ks-appearance', Appearance)
})()
