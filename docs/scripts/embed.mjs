import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

export function localEncoder(python, directory) {
  if (!python || !directory) return
  const script = fileURLToPath(new URL('../../examples/places/encode.py', import.meta.url))
  const pending = new Map()
  let number = 0
  let child

  function finish(id, result) {
    const entry = pending.get(id)
    if (!entry) return
    pending.delete(id)
    clearTimeout(entry.timer)
    entry.resolve(result)
  }

  function start() {
    const worker = spawn(python, ['-B', script, directory, '--stdin'], {
      stdio: ['pipe', 'pipe', 'inherit'],
    })
    const stop = () => {
      if (worker !== child) return
      child = undefined
      for (const id of pending.keys()) finish(id)
      if (worker.exitCode === null) worker.kill()
    }
    worker.once('error', stop)
    worker.once('close', stop)
    worker.stdin.on('error', stop)
    createInterface({ input: worker.stdout }).on('line', line => {
      try {
        const { id, vector } = JSON.parse(line)
        finish(id, vector)
      } catch { stop() }
    })
    return worker
  }

  process.once('exit', () => child?.kill())
  return query => new Promise(resolve => {
    if (pending.size >= 8) return resolve()
    child ??= start()
    const id = ++number
    const timer = setTimeout(() => {
      finish(id)
      if (!pending.size) child?.kill()
    }, 3000)
    pending.set(id, { resolve, timer })
    child.stdin.write(JSON.stringify({ id, query }) + '\n')
  })
}
