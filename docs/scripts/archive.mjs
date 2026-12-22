import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, utimesSync } from 'node:fs'
import { dirname, join } from 'node:path'

// Normalize only the staged copies. Two checkouts can disagree on both modes and timestamps.
const zipEpoch = Date.UTC(1980, 0, 1) / 1000

export function archive(stage, sources, { compress = true } = {}) {
  const files = new Set()
  for (const [directory, names] of sources) {
    for (const name of names) {
      if (files.has(name) || name.startsWith('-') ||
          name.split(/[\\/]/).some(part => !part || part === '..' || part === '.')) {
        throw Error('Invalid or repeated archive entry ' + name)
      }
      files.add(name)
      const file = join(stage, name)
      mkdirSync(dirname(file), { recursive: true })
      copyFileSync(join(directory, name), file)
      chmodSync(file, 0o644)
      utimesSync(file, zipEpoch, zipEpoch)
    }
  }
  return execFileSync('zip', ['-X', compress ? '-6' : '-0', '-q', '-', ...files], {
    cwd: stage, env: { ...process.env, TZ: 'UTC', ZIPOPT: '' },
  })
}
