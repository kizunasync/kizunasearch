import { existsSync, realpathSync, statSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { project, safeText } from './management.mjs'

export function workdir(requested, start = process.cwd(), env = process.env) {
  const explicit = requested ?? env.SUPABASE_WORKDIR
  if (explicit != null) {
    const path = resolve(start, explicit)
    if (!explicit || !statSync(path, { throwIfNoEntry: false })?.isDirectory()) {
      throw Error('Choose an existing project directory with --workdir.')
    }
    return realpathSync(path)
  }
  let path = start
  while (true) {
    if (['config.jsonc', 'config.json', 'config.toml'].some(name => existsSync(join(path, 'supabase', name)))) {
      return path
    }
    if (path === dirname(path)) return start
    path = dirname(path)
  }
}

export const selfHosted = ref => typeof ref === 'string' && /^self:[a-z][a-z0-9_]{0,40}$/.test(ref)

export function targetFlags(input, directory) {
  const flags = { ...input }
  if (flags.remote !== undefined) {
    if (flags.project || flags.catalog || flags.management) {
      throw Error('Choose one target. Use --remote on its own or --management with --project.')
    }
    let ref = flags.remote
    if (ref.startsWith('self:') && !selfHosted(ref)) {
      throw Error('Use --remote=self:NAME with 1 to 41 lowercase letters, digits or underscores, starting with a letter.')
    }
    if (ref === ':linked:') {
      const file = join(directory, 'supabase', '.temp', 'project-ref')
      if (!existsSync(file)) throw Error('No linked project. Specify --remote=PROJECT_REF.')
      ref = project(readFileSync(file, 'utf8').trim())
    }
    flags.management = true
    flags.project = selfHosted(ref) ? ref : project(ref)
  } else if (flags.project) {
    if (!flags.management) throw Error('Use --project with --management or pass --remote=PROJECT_REF.')
    project(flags.project)
  }
  if (flags.management && flags.catalog) throw Error('Choose a catalog or a connected project.')
  if (flags['dry-run'] && flags.apply) throw Error('Choose --dry-run or --apply.')
  return flags
}

const truthy = x => Boolean(x) && !['no', 'false', '0'].includes(String(x).toLowerCase())

export function caller(flags, env = process.env, tty = process.stdin.isTTY && process.stdout.isTTY) {
  if (!['auto', 'yes', 'no'].includes(flags.agent ?? 'auto')) throw Error('Use --agent=auto, yes or no.')
  const auto = ['CODEX_THREAD_ID', 'CLAUDECODE', 'CURSOR_AGENT', 'GEMINI_CLI', 'AI_AGENT', 'KIZUNASEARCH_AGENT']
    .some(name => truthy(env[name]))
  const agent = flags.agent === 'yes' || (flags.agent !== 'no' && auto)
  const format = flags['output-format'] ?? (flags.json || agent ? 'json' : 'text')
  if (!['text', 'json', 'stream-json'].includes(format) || flags.json && format !== 'json') {
    throw Error('Choose one output format. Use text, json or stream-json.')
  }
  return {
    format, agent, envelope: flags['output-format'] != null,
    interactive: Boolean(tty && !agent && !truthy(env.CI) && format === 'text'),
  }
}

const failureTypes = [
  ['APPROVAL_REQUIRED', /requires --|reviewed digest|confirm the target/i, 'Review the target and digest with its owner.', 'setup/deployment'],
  ['PLAN_STALE', /digest differs|changed|stale|interrupted|inspect the project/i, 'Inspect the current project and make a new plan.', 'setup/lifecycle'],
  ['AUTH_REQUIRED', /SUPABASE_ACCESS_TOKEN|publishable key|HTTP (401|403)|user token/i, 'Check the authorized session and selected project.', 'setup/connections'],
  ['TARGET_REQUIRED', /project ref|existing project|choose one target|linked project|target project|--remote/i, 'Provide the exact project reference or a fresh schema catalog.', 'setup/connections'],
  ['OUTPUT_EXISTS', /Output file exists/, 'Choose a new output file.', 'reference/cli'],
  ['REQUEST_FAILED', /failed|timed out|unavailable|did not respond|HTTP [45]|fetch|could not|missing binary/i, 'Inspect the operation and connectivity before retrying.', 'reference/troubleshooting'],
]

export function failure(error, version) {
  const message = error?.code === 'EEXIST' ? 'Output file exists. Choose a new path.' :
    error?.code === 'ENOENT' ? 'Check the input file and working directory.' :
    error instanceof SyntaxError ? 'Check the JSON input.' :
    error?.code?.startsWith('ERR_PARSE_ARGS') ? 'Invalid options. Run kizunasearch --help.' :
    safeText(error?.message ?? 'The command failed.')
  const [code, , next_action, page] = failureTypes.find(([, pattern]) => pattern.test(message)) ??
    ['INVALID_INPUT', null, 'Check the required flags and input types.', 'reference/cli']
  return {
    code, message, next_action,
    docs_url: 'https://search.kizunasync.com/' + page + '?version=' + encodeURIComponent(version),
    ...(error?.operationId && { operation: error.operationId }),
  }
}
