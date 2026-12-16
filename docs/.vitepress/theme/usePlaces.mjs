import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { defaultPlace, places, readPlace, samplePlaces, validPlace } from '../../shared/places.mjs'

export function usePlaces(preview) {
  const state = ref({ ...defaultPlace })
  const sent = ref({ ...defaultPlace })
  const data = ref(samplePlaces(defaultPlace))

  const selected = ref(data.value.hits[0]?.id)
  const hovered = ref(null)
  const focused = ref(null)
  const busy = ref(false)
  const list = ref(null)
  const error = ref('')

  const elapsed = ref(null)

  const points = computed(() => data.value.hits.map(hit => ({
    ...places.find(p => p.id === hit.id), distance: Math.round(hit.distance_m), label: hit.fields.title,
  })))

  let sequence = 0
  let timer
  let active

  function reveal(id) {
    const panel = list.value
    if (!panel) return
    const row = Array.from(panel.children).find(child => child.dataset.place === id)
    if (!row) return
    const bottom = row.offsetTop + row.offsetHeight
    if (row.offsetTop < panel.scrollTop) panel.scrollTop = row.offsetTop
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight
  }

  function placeBindings(id, pin = false) {
    const leave = () => {
      if (hovered.value === id) hovered.value = null
    }
    return {
      'aria-pressed': selected.value === id,
      'data-preview': (hovered.value ?? focused.value) === id ? '' : null,
      onPointerenter(event) {
        if (event.pointerType === 'touch') return
        hovered.value = id
        if (pin) reveal(id)
      },
      onPointerleave: leave,
      onPointercancel: leave,
      onFocus(event) {
        if (!event.currentTarget.matches(':focus-visible')) return
        focused.value = id
        if (pin) reveal(id)
      },
      onBlur() {
        if (focused.value === id) focused.value = null
      },
      onClick() {
        selected.value = id
        if (pin) reveal(id)
      },
    }
  }

  function patch(values) {
    state.value = { ...state.value, ...values }
  }

  function refresh() {
    const step = ++sequence
    clearTimeout(timer)
    active?.abort()
    error.value = ''
    const input = { ...state.value, query: state.value.query.trim() }
    if (!validPlace(input)) {
      busy.value = false
      error.value = 'Enter a phrase of up to 80 characters.'
      return
    }
    busy.value = true
    timer = setTimeout(async () => {
      const request = new AbortController()
      active = request
      const timeout = setTimeout(() => request.abort(), 6500)
      const start = performance.now()
      try {
        const response = await fetch('/api/places', {
          method: 'POST',
          signal: request.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        })
        if (step !== sequence) return
        if (response.status === 404 || response.status === 405) throw Error('Demo route unavailable')
        if (response.status >= 400 && response.status < 500) {
          error.value = 'The database rejected the request. Check your search settings.'
          return
        }
        if (!response.ok) throw Error()
        const next = await response.json()
        if (step !== sequence) return
        data.value = next
        elapsed.value = Math.round(performance.now() - start)
      } catch {
        if (step !== sequence) return
        data.value = { ...samplePlaces(input), source: 'offline' }
        elapsed.value = null
      } finally {
        clearTimeout(timeout)
        if (step === sequence) {
          busy.value = false
          hovered.value = null
          focused.value = null
          selected.value = data.value.hits[0]?.id
          if (list.value) list.value.scrollTop = 0
          sent.value = { ...input, mode: data.value.mode }
        }
      }
    }, 170)
  }

  watch(state, refresh, { deep: true })
  let observer

  onMounted(() => {
    if (preview && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        refresh()
      }, { rootMargin: '200px' })
      observer.observe(preview.value)
      return
    }
    state.value = preview ? { ...defaultPlace } : readPlace(new URLSearchParams(location.search))
  })

  onUnmounted(() => {
    sequence++
    observer?.disconnect()
    active?.abort()
    clearTimeout(timer)
  })

  return {
    state, sent, data, busy, list, error, elapsed, points, patch, placeBindings,
  }
}
