export function mountProducts(root, supabase) {
  const form = document.createElement('form')

  const input = document.createElement('input')
  input.setAttribute('aria-label', 'Product')
  input.value = 'headphones'
  input.maxLength = 80
  input.required = true

  const button = document.createElement('button')
  button.textContent = 'Search'
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  const list = document.createElement('ul')
  form.append(input, button, status, list)
  root.replaceChildren(form)

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const q = input.value.trim()
    if (!q || button.disabled) return
    button.disabled = true
    input.disabled = true
    list.replaceChildren()
    status.textContent = 'Searching…'

    try {
      const { data, error } = await supabase.rpc('kizunasearch_products', {
        q: q,
      })

      if (error) throw error

      list.replaceChildren(
        ...data.map((hit) => {
          const item = document.createElement('li')
          item.textContent = hit.fields.name ?? hit.id
          return item
        }),
      )
      status.textContent = data.length ? '' : 'Try a different product name.'
    } catch {
      status.textContent = 'Search failed. Try again.'
    } finally {
      button.disabled = false
      input.disabled = false
      input.focus()
    }
  })
}
