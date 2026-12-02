export async function pairedCall(action, input = {}) {
  let response
  try {
    response = await fetch('/connect/' + action, {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      mode: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    throw Error('Studio lost its connection. Check the terminal and inspect the project before retrying.')
  }
  const value = await response.json().catch(() => null)
  if (response.ok && value) return value
  const error = Error(value?.error || 'Check the terminal and reconnect to your project.')
  if (Array.isArray(value?.changes)) error.changes = value.changes
  if (value?.operationId) error.operationId = value.operationId
  throw error
}
