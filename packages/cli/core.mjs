import wasm from './wasm.mjs'

const encoder = new TextEncoder()
const decoder = new TextDecoder()
let bridge

function createBridge() {
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(wasm)
    : Uint8Array.from(atob(wasm), char => char.charCodeAt(0))
  const instance = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
  // A synchronous preview can reuse one buffer for both directions.
  return { instance, buffer: new Uint8Array(64 * 1024) }
}

function normalized({ table, key, search, types, return: fields, roles, weights, geo, vector, filters, proximity, fragments, where, tuning }) {
  return { table, key, search, types, return: fields, roles, weights, geo, vector, filters, proximity, fragments, where, tuning }
}

export function compile(config, previous) {
  const input = JSON.stringify({config: normalized(config), previous: previous && normalized(previous)})
  const { instance, buffer } = bridge ??= createBridge()
  instance.reset()
  const { read, written } = encoder.encodeInto(input, buffer)
  let used = written
  try {
    if (read !== input.length) throw Error('The configuration exceeds the planner limit.')
    for (let i = 0; i < written; i++) {
      if (instance.push(buffer[i]) !== 1) throw Error('The configuration exceeds the planner limit.')
    }
    const size = instance.run()
    if (size < 1 || size > 16 * 1024) throw Error('The planner returned an invalid response.')
    used = Math.max(used, size)
    for (let i = 0; i < size; i++) buffer[i] = instance.read(i)
    const result = JSON.parse(decoder.decode(buffer.subarray(0, size)))
    if (!result.ok) throw Error(result.error)
    return result
  } finally {
    buffer.fill(0, 0, used)
  }
}
