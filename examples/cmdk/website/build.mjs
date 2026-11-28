import { build } from 'vite'
import { copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = fileURLToPath(new URL('../../../docs/site/public/demos/', import.meta.url))

await build({
  root,
  mode: 'production',
  configFile: false,
  envDir: false,
  publicDir: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: output,
    emptyOutDir: false,
    lib: {
      entry: root + 'website/catalog.tsx',
      formats: ['es'],
      fileName: () => 'cmdk.js',
      cssFileName: 'cmdk',
    },
  },
})
await copyFile(root + 'website/index.html', output + 'cmdk.html')
