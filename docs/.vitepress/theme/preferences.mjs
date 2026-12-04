import { ref, onMounted, onUnmounted } from 'vue'

export function preference(name, choices, fallback) {
  const key = name === 'client' ? 'kizunasearch:client-v2' : 'kizunasearch:' + name
  const value = ref(fallback)

  function restore() {
    let selected = new URL(location.href).searchParams.get(name)
    if (choices.includes(selected)) {
      if (name !== 'client') {
        try { localStorage.setItem(key, selected) } catch {}
      }
    } else {
      try { selected = localStorage.getItem(key) } catch {}
    }
    value.value = choices.includes(selected) ? selected : fallback
  }

  function choose(next) {
    if (!choices.includes(next)) return
    value.value = next
    try { localStorage.setItem(key, next) } catch {}
    const url = new URL(location.href)
    url.searchParams.set(name, next)
    history.replaceState(history.state, '', url)
    window.dispatchEvent(new Event(key))
  }

  onMounted(() => {
    restore()
    window.addEventListener(key, restore)
    window.addEventListener('popstate', restore)
  })
  onUnmounted(() => {
    window.removeEventListener(key, restore)
    window.removeEventListener('popstate', restore)
  })
  return { value, choose, restore }
}

export const clientLabels = { sdk: 'KizunaSearch SDK', supabase: 'Supabase RPC' }

export function clientPreference() {
  return preference('client', Object.keys(clientLabels), 'sdk')
}
