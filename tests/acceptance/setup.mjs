import { spawn } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const fixture = fileURLToPath(new URL('./clients/', import.meta.url))
const version = JSON.parse(readFileSync(root + 'packages/cli/package.json')).version
const supabaseJS = JSON.parse(readFileSync(root + 'examples/cmdk/package.json')).dependencies['@supabase/supabase-js']
const supabaseSwift = readFileSync(root + 'sdks/swift/Package.swift', 'utf8').match(/supabase-swift\.git", from: "([^"]+)"/)?.[1]
if (!supabaseJS || !supabaseSwift) throw Error('Check the Supabase versions in the example and Swift package.')
const kotlinVersion = readFileSync(root + 'sdks/kotlin/build.gradle', 'utf8').match(/^version = '([^']+)'$/m)?.[1]
const swiftVersion = readFileSync(root + 'sdks/swift/README.md', 'utf8').match(/exact: "([^"]+)"/)?.[1]
if (!kotlinVersion || !swiftVersion) throw Error('Pin the Kotlin version in sdks/kotlin/build.gradle and the Swift version in sdks/swift/README.md.')
const gradle = process.env.GRADLE_BIN || 'gradle'
const registry = process.argv.includes('--registry')

export function workspace() {
  const path = process.env.KS_WORK
  if (!path) throw Error('Provide a private, empty KS_WORK directory for the client builds.')
  mkdirSync(path, { recursive: true, mode: 0o700 })
  const work = realpathSync(path)
  const marker = join(work, '.kizunasearch-fixture')
  if (!existsSync(marker)) {
    if (readdirSync(work).length && !existsSync(marker)) throw Error('Use an empty fixture directory.')
    try {
      writeFileSync(marker, work, { flag: 'wx', mode: 0o600 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  if (lstatSync(marker).isSymbolicLink() || readFileSync(marker, 'utf8') !== work) throw Error('The fixture root changed.')
  return work
}

export function execute(cwd, command, args, settings = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd, env: { ...process.env, ...settings }, stdio: 'inherit', timeout: 420000,
    })
    child.on('error', reject)
    child.on('exit', (code, signal) => {
      if (code === 0) resolve()
      else reject(Error(command + ' stopped with ' + (signal ?? code)))
    })
  })
}

export const names = ['cli', 'javascript', 'typescript', 'python', 'python-async', 'dart', 'csharp', 'kotlin', 'swift']

const work = workspace()

export async function setup(name) {
  function fixturePath(output) {
    const to = resolve(work, output)
    mkdirSync(dirname(to), { recursive: true })
    if (relative(work, realpathSync(dirname(to))).startsWith('..') ||
        (existsSync(to) && lstatSync(to).isSymbolicLink())) throw Error('Unsafe fixture target')
    return to
  }

  function put(input, output) {
    const to = fixturePath(output)
    const source = input.startsWith('sdks/') || input.startsWith('examples/') ? root + input : fixture + input
    if (lstatSync(source).isDirectory()) {
      cpSync(source, to, { recursive: true, filter: path => !lstatSync(path).isSymbolicLink() })
    } else copyFileSync(source, to)
  }

  function includeGuide(language, destination, extension) {
    const guide = readFileSync(root + 'sdks/' + language + '/README.md', 'utf8')
    const examples = [...guide.matchAll(/^```(swift|kotlin)\n([\s\S]*?)^```$/gm)]
      .filter(match => match[1] === language && match[2].startsWith('import '))
    if (examples.length !== 2) throw Error('Expected both consumer examples for ' + language)
    for (const [i, match] of examples.entries()) {
      writeFileSync(fixturePath(destination + '/Guide' + i + '.' + extension), match[2])
    }
  }

  if (['cli', 'javascript', 'typescript'].includes(name)) {
    put('cli.mjs', 'node/cli.mjs')
    put('javascript.mjs', 'node/javascript.mjs')
    put('typescript.ts', 'node/typescript.ts')
    const cwd = join(work, 'node')
    if (!registry) {
      await execute(root + 'packages/cli', 'npm', ['pack', '--silent', '--pack-destination', cwd])
    }
    writeFileSync(fixturePath('node/package.json'), JSON.stringify({ private: true, type: 'module' }))
    const candidate = registry ? 'kizunasearch@' + version : './kizunasearch-' + version + '.tgz'
    await execute(cwd, 'npm', [
      'install', '--no-audit', '--no-fund', '--ignore-scripts', '--no-save',
      '@supabase/supabase-js@' + supabaseJS, candidate,
    ])
  } else if (name === 'python' || name === 'python-async') {
    put('python.py', 'python/run.py')
    put('examples/platforms/products.py', 'python/products.py')
    put('sdks/python/kizunasearch.py', 'python/kizunasearch.py')
    await execute(work, 'python3', ['-c', 'import supabase; print("supabase-py", supabase.__version__)'])
  } else if (name === 'dart') {
    put('sdks/dart/pubspec.yaml', 'dart/pubspec.yaml')
    put('sdks/dart/lib', 'dart/lib')
    put('dart.dart', 'dart/bin/main.dart')
    await execute(join(work, 'dart'), 'dart', ['pub', 'get'])
  } else if (name === 'csharp') {
    for (const file of ['KizunaSearch.cs', 'KizunaSearch.csproj', 'SupabaseSearch.cs']) {
      put('sdks/csharp/' + file, 'adapter/' + file)
    }
    put('Live.csproj', 'csharp/Live.csproj')
    put('Program.cs', 'csharp/Program.cs')
    put('examples/platforms/Products.cs', 'csharp/Products.cs')
    await execute(join(work, 'csharp'), 'dotnet', ['build', '-c', 'Release', '--nologo'])
  } else if (name === 'kotlin') {
    const cwd = join(work, 'kotlin')
    const env = { KS_VERSION: kotlinVersion }
    if (!registry) {
      await execute(root + 'sdks/kotlin', gradle, [
        '--no-daemon', '--max-workers=3', 'publishLibraryPublicationToStagingRepository',
      ])
      env.KS_STAGING = root + 'sdks/kotlin/build/staging'
    }
    put('build.gradle', 'kotlin/build.gradle')
    put('Main.kt', 'kotlin/src/main/kotlin/Main.kt')
    includeGuide('kotlin', 'kotlin/src/main/kotlin', 'kt')
    writeFileSync(fixturePath('kotlin/settings.gradle'), `
      pluginManagement { repositories { mavenCentral(); gradlePluginPortal() } }
      rootProject.name = 'live'
    `)
    await execute(cwd, gradle, ['--no-daemon', '--max-workers=3', 'installDist'], env)
  } else if (name === 'swift') {
    const cwd = join(work, 'swift')
    includeGuide('swift', registry ? 'remote/Tests/LiveTests' : 'swift/Tests/KizunaSearchTests', 'swift')
    if (registry) {
      put('LiveTests.swift', 'remote/Tests/LiveTests/LiveTests.swift')
      put('examples/platforms/Products.swift', 'remote/Tests/LiveTests/Products.swift')
      writeFileSync(fixturePath('remote/Package.swift'), `// swift-tools-version: 6.1
import PackageDescription

let package = Package(
    name: "RemoteConsumer", platforms: [.macOS(.v13)],
    dependencies: [
        .package(url: "https://github.com/kizunasync/kizunasearch-swift.git", exact: "${swiftVersion}"),
        .package(url: "https://github.com/supabase/supabase-swift.git", from: "${supabaseSwift}")
    ],
    targets: [.testTarget(name: "LiveTests", dependencies: [
        .product(name: "KizunaSearch", package: "kizunasearch-swift"),
        .product(name: "Supabase", package: "supabase-swift")
    ])]
)
`)
      return
    }
    for (const name of ['Package.swift', 'Sources', 'Tests']) put('sdks/swift/' + name, 'swift/' + name)
    put('LiveTests.swift', 'swift/Tests/KizunaSearchTests/LiveTests.swift')
    put('examples/platforms/Products.swift', 'swift/Tests/KizunaSearchTests/Products.swift')
    await execute(cwd, 'swift', ['test', '-j', '4', '--filter', 'KizunaSearchTests.SearchTests'])
  } else throw Error('Unknown language ' + name)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const selected = process.argv.slice(2).filter(s => !s.startsWith('--'))
  const targets = selected.length ? selected : names.filter(n => !['cli', 'typescript', 'python-async'].includes(n))
  for (const target of targets) await setup(target)
}
