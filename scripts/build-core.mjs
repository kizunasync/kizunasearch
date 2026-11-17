import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const root = new URL('../', import.meta.url)
execFileSync('cargo', ['build', '--locked', '--release', '--target', 'wasm32-unknown-unknown', '-p', 'kizunasearch-wasm'],
  {cwd: root, stdio: 'inherit'})
const bytes = readFileSync(new URL('target/wasm32-unknown-unknown/release/kizunasearch_wasm.wasm', root))
const module = new WebAssembly.Module(bytes)
for (const name of ['reset','push','run','read']) {
  if (!WebAssembly.Module.exports(module).some(entry => entry.name === name)) throw Error('Missing export ' + name)
}
writeFileSync(new URL('packages/cli/wasm.mjs', root), "export default '" + bytes.toString('base64') + "'\n")
