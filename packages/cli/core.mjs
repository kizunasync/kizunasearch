import wasm from './wasm.mjs'
let instance
function normalized({ table, key, search, types, return: fields, roles, weights, geo, vector, filters, proximity, fragments, where, tuning }) {
  return { table, key, search, types, return: fields, roles, weights, geo, vector, filters, proximity, fragments, where, tuning }
}

export function compile(config, previous) {
  if (!instance) {
    const bytes = Uint8Array.from(atob(wasm), char => char.charCodeAt(0))
    instance = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
  }
  const input = JSON.stringify({config: normalized(config), previous: previous && normalized(previous)})
  instance.reset()
  for (const byte of new TextEncoder().encode(input)) {
    if (instance.push(byte) !== 1) throw Error('The configuration exceeds the planner limit.')
  }
  const size = instance.run()
  if (size < 1 || size > 65536) throw Error('The planner returned an invalid response.')
  const bytes = Uint8Array.from({length: size}, (_, i) => instance.read(i))
  const result = JSON.parse(new TextDecoder().decode(bytes))
  if (!result.ok) throw Error(result.error)
  return result
}
