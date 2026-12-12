import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const { version, name } = JSON.parse(readFileSync(root + 'packages/cli/package.json', 'utf8'))
assert.equal(name, 'kizunasearch')
assert.match(version, /^\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?$/)
const group = 'com.kizunasync'
const prefix = [group.replaceAll('.', '/'), name, version].join('/')
const staged = join(root, 'sdks/kotlin/build/staging', prefix)
const signingKey = process.env.KIZUNASEARCH_SIGNING_KEY
if (!signingKey || !/^[0-9A-F]{16,64}$/i.test(signingKey)) {
  throw Error('Provide the public key fingerprint in KIZUNASEARCH_SIGNING_KEY.')
}
const stem = name + '-' + version
const files = ['.pom', '.module', '.jar', '-sources.jar', '-javadoc.jar'].map(suffix => stem + suffix)
const read = file => readFileSync(join(staged, file))
const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest('hex')
const pom = read(stem + '.pom').toString()
for (const [field, value] of Object.entries({ groupId: group, artifactId: name, version })) {
  assert(pom.includes('<' + field + '>' + value + '</' + field + '>'), field)
}
const module = JSON.parse(read(stem + '.module'))
assert.equal(module.component.group, group)
assert.equal(module.component.module, name)
assert.equal(module.component.version, version)
for (const variant of module.variants) {
  for (const item of variant.files ?? []) {
    assert(files.includes(item.name))
    assert.equal(item.sha256, digest('sha256', read(item.name)), item.name)
  }
}

const outputs = join(root, 'artifacts')
mkdirSync(outputs, { recursive: true })
const staging = mkdtempSync(join(outputs, 'central-'))
const dist = join(staging, prefix)
mkdirSync(dist, { recursive: true })
const entries = []
for (const file of files) {
  const input = join(staged, file)
  assert(lstatSync(input).isFile(), input)
  if (file.endsWith('.jar')) {
    const license = execFileSync('unzip', ['-p', input, 'META-INF/LICENSE'])
    assert(license.equals(readFileSync(root + 'LICENSE')), file)
  }
  const bytes = read(file)
  const target = join(dist, file)
  writeFileSync(target, bytes, { flag: 'wx' })
  entries.push(file)
  for (const algorithm of ['md5', 'sha1', 'sha256', 'sha512']) {
    const hash = digest(algorithm, bytes)
    assert.equal(read(file + '.' + algorithm).toString().trim(), hash)
    writeFileSync(target + '.' + algorithm, hash, { flag: 'wx' })
    entries.push(file + '.' + algorithm)
  }
  execFileSync('gpg', [
    '--local-user', signingKey, '--armor', '--detach-sign',
    '--output', target + '.asc', target,
  ], { stdio: 'inherit' })
  execFileSync('gpg', ['--batch', '--no-auto-key-retrieve', '--verify', target + '.asc', target])
  entries.push(file + '.asc')
}
const bundle = join(staging, stem + '.zip')
execFileSync('zip', ['-X', '-q', bundle, ...entries.map(file => prefix + '/' + file)], { cwd: staging })
const contents = execFileSync('unzip', ['-Z1', bundle], { encoding: 'utf8' }).trim().split('\n')
assert.deepEqual(contents, entries.map(file => prefix + '/' + file))
execFileSync('unzip', ['-tq', bundle])
console.log('Verified', files.length, 'signatures and', contents.length, 'bundle entries.')
console.log('SHA-256', digest('sha256', readFileSync(bundle)))
console.log(bundle)
