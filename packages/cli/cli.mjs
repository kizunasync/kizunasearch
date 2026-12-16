#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { caller, failure, targetFlags, workdir } from './session.mjs'
import { parseArgs } from 'node:util'
import { createRequire } from 'node:module'
import { catalogSQL } from './planner.mjs'
import { catalog, execute, inspectCommand, save } from './commands.mjs'
import { safeText } from './management.mjs'

const version = createRequire(import.meta.url)('./package.json').version
const help = `KizunaSearch ${version}

  kizunasearch                         Open the interactive control panel
  kizunasearch schema                  Print the read-only SQL Editor query
  kizunasearch inspect --catalog FILE  List tables, columns and installed searches
  kizunasearch setup --table products --key id --search name --return name,brand
  kizunasearch edit --config FILE --search title,body
  kizunasearch info --management --project REF --table products
  kizunasearch delete --config FILE --out remove.sql
  kizunasearch search --table products --query headphones
  kizunasearch export --table products --catalog FILE --out CONFIG
  kizunasearch doctor --table products --remote=REF
  kizunasearch lint --config FILE --catalog FILE
  kizunasearch skill display           Show the agent guide for this version
  kizunasearch apply --plan FILE --remote=REF --sha256 DIGEST --confirm REF --yes
  kizunasearch migration --plan FILE --remote=REF --sha256 DIGEST --out FILE
  kizunasearch status --operation ID   Read or reconcile an operation receipt
  kizunasearch docs search "row security"
  kizunasearch docs read guide
  kizunasearch mcp                     Serve tools on stdio, read-only by default
  kizunasearch serve                   Start a token-protected local API
  kizunasearch embed --model ID --text TEXT
  kizunasearch interpret --model ID --query TEXT
  kizunasearch backfill --model ID --config FILE --field name --catalog FILE --out FILE
  kizunasearch embeddings setup --config FILE --field name --model NAME:TAG --revision DIGEST
  kizunasearch embeddings status|backfill|retry|detach --config FILE --field name
  kizunasearch embeddings work --config FILE --field name --model NAME:TAG --revision DIGEST --catalog JOBS --out FILE
  kizunasearch studio                  Open the local Studio bridge

Migration options
  --catalog FILE       Load the tables JSON from SQL Editor
  --management         Connect using SUPABASE_ACCESS_TOKEN and --project REF
  --config FILE        Read a saved configuration
  --search LIST        Index names or name:type pairs, separated by commas; edit replaces the installed list
  --return LIST        Include exactly these fields in results (default search fields); edit replaces the installed list
  --roles LIST         Choose authenticated, anon or both
  --geo COLUMN         Add a geography(Point,4326) column, or off to remove it
  --vector COLUMN      Add a vector(n) column, or off to remove it
  --fragments          Match partial and compact words on short labels
  --proximity          Enable ordered word gaps (--no-proximity to disable)
  --where LIST         Apply fixed filters to every search, e.g. published:true,archived:false
  --weights LIST       Set field weights, e.g. title:5,body:1 or off
  --tuning JSON        Set table defaults, e.g. '{"full_tolerance":true}'. Omit to keep them or use off to remove them.
  --filters            Enable request filters (--no-filters to disable)
  --out FILE           Save SQL to a new file
  --save-plan FILE     Save one connected preview for owner review
  --plan FILE          Recheck the reviewed change for migration, apply, mcp or serve
  --save-config FILE   Save configuration to a new file
  --sha256 DIGEST      Reject SQL that differs from the reviewed migration
  --allow-apply        Let a paired Studio ask for approval on --remote=REF
  --apply              Requires a target, --confirm REF --yes and --sha256 DIGEST
  --platform NAME      Include a client example in JSON or print it with --out FILE
  --client NAME        Choose sdk (default) or supabase for --platform
  --workdir PATH       Resolve inputs and outputs from a project directory
  --remote[=REF]       Choose a linked project, explicit ref or self:PROFILE
  --agent auto|yes|no  Set the caller mode independently of the output format
  --dry-run            Preview a migration without saving or applying anything
  --output-format FMT  Use text, json or stream-json
  --no-color           Suppress terminal color
  --json, --agent=yes  Emit the compact JSON format without prompting

Search reads SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and optional SUPABASE_USER_JWT.
Use --options JSON for matching, typos, prefixes, location or ranking and --page JSON for facets and pagination. On a v6 custom function, try --options '{"tuning":{"full_tolerance":true}}' to match inside words.
Use docs read reference/cli for examples.
Plan is an alias for setup. Only an explicit apply changes a database.`
const strings = 'catalog config table key search weights tuning where return roles out save-config sha256 project confirm page geo vector agent query options field comparison model text platform client revision eligible limit workdir remote output-format operation plan save-plan'.split(' ')
const switches = 'json management filters no-filters fragments no-fragments proximity no-proximity apply allow-apply yes version embed interpret no-color dry-run'.split(' ')
const options = Object.fromEntries([...strings.map(k => [k,{type:'string'}]),...switches.map(k => [k,{type:'boolean'}])])
const args = process.argv.slice(2).map(value => value === '--remote' ? '--remote=:linked:' : value)
const parser = { args, options: { ...options, help: { type: 'boolean', short: 'h' } }, allowPositionals: true }
const meta = { version, target: null, command: 'help' }
const line = data => console.log(JSON.stringify(data))
let mode
let started = false

function startStream() {
  if (mode.format === 'stream-json' && !started) {
    line({ ...meta, event: 'start' })
    started = true
  }
}

// Recover only the output preferences when strict parsing failed. Never dispatch these values.
function errorMode() {
  const { values, positionals: [command] } = parseArgs({ ...parser, strict: false })
  meta.command = values.version ? 'version' : (command ?? 'help')
  const format = values['output-format']
  return caller({
    agent: ['yes', 'no'].includes(values.agent) ? values.agent : 'auto',
    json: values.json === true && !['text', 'stream-json'].includes(format),
    'output-format': ['text', 'json', 'stream-json'].includes(format) ? format : undefined,
  })
}

async function main() {
  const { values, positionals: [command, ...rest] } = parseArgs(parser)
  mode = caller(values)
  const json = mode.format !== 'text'
  meta.command = values.version ? 'version' : (command ?? 'help')
  if (values['no-color'] || json) process.env.NO_COLOR = '1'
  const directory = workdir(values.workdir)
  process.chdir(directory)
  const flags = targetFlags(values, directory)
  meta.target = flags.project ?? (flags.catalog ? 'catalog' : null)
  const streaming = mode.format === 'stream-json'
  const server = ['mcp','serve','studio'].includes(command)
  if (!server) startStream()
  const emit = (result, human) => {
    if (!json) return console.log(human ?? JSON.stringify(result, null, 2))
    if (!mode.envelope) return line({ version, ...result })
    const untrusted = ['inspect','info','search','interpret'].includes(command)
    line({ ...meta, ...(streaming && { event: 'result' }), status: result.ok === false ? 'incomplete' : 'ok', data: result,
      ...(untrusted && { untrusted_data: true }) })
  }
  if (flags.version) return emit({},version)
  if (flags.help || command === 'help') return emit({help},help)
  if (flags['allow-apply'] && command !== 'studio') throw Error('Use --allow-apply only with studio --remote=REF.')
  if (flags['save-plan'] !== undefined && (!flags['save-plan'] || !flags.management || !flags.project ||
      !['plan', 'setup', 'edit', 'delete'].includes(command) || flags.apply)) {
    throw Error('Saving a plan requires --remote=REF and a preview of setup, edit or delete.')
  }
  if (flags.plan !== undefined || ['migration', 'apply'].includes(command)) {
    if (!['apply', 'migration', 'mcp', 'serve'].includes(command) || rest.length) {
      throw Error('Use --plan FILE with apply, migration, mcp or serve.')
    }
    const allowed = new Set(['management', 'project', 'remote', 'plan', 'sha256', 'agent', 'json',
      'output-format', 'workdir', 'no-color', ...(command === 'migration' ? ['out'] : ['yes', 'confirm'])])
    if (Object.keys(flags).some(key => !allowed.has(key))) {
      throw Error('Do not override the settings of a reviewed plan. Make a new preview.')
    }
    const { reviewedChange, migrationPath } = await import('./review.mjs')
    const review = await reviewedChange(flags, command)
    if (command === 'apply') {
      const result = await review.apply(flags.sha256)
      return emit(result, 'Verified ' + result.operation + ' on ' + result.target + '. Receipt ' + result.operationId)
    }
    if (command === 'migration') {
      const { sql, ...result } = await review.exportSQL(flags.sha256)
      const path = flags.out ?? migrationPath(result.table)
      await save(path, sql)
      return emit({ ...result, path }, 'Saved the reviewed migration to ' + safeText(path) + '.')
    }
    flags.review = review
  }
  if (!command || command === 'init') {
    if (!mode.interactive) {
      if (command) throw Error('Use setup with flags or --config for noninteractive input.')
      return emit({ help }, help)
    }
    if (flags.apply || flags['dry-run'] || rest.length) throw Error('Choose an operation from the control panel.')
    return (await import('./terminal.mjs')).terminal(flags,version)
  }
  if (flags.apply && !['setup','edit','delete'].includes(command)) {
    throw Error('Apply is available only with setup, edit and delete.')
  }
  if (flags['dry-run'] && !['plan','setup','edit','delete','upgrade','deprovision'].includes(command)) {
    throw Error('Use --dry-run with a migration command.')
  }
  if (flags.management && !flags.project) throw Error('Provide a target project ref.')
  if (command === 'skill' && rest[0] === 'display' && rest.length <= 2) {
    const path = rest[1] ?? 'SKILL.md'
    const asset = path === 'SKILL.md' || /^references\/(setup|search|geo-and-ai|diagnostics)\.md$/.test(path)
    const markdown = asset ? await readFile(new URL(path, import.meta.url), 'utf8')
      : (await (await import('./agent.mjs')).docs('read', path)).markdown
    return emit({ markdown }, 'KizunaSearch ' + version + '\n\n' + markdown)
  }
  if (command === 'status' && flags.operation) {
    if (rest.length || flags.catalog) throw Error('Use --operation with an optional explicit project.')
    const { status } = await import('./operations.mjs')
    return emit(await status(flags.operation, flags.project))
  }
  if (flags.client !== undefined && (!flags.platform || !['sdk', 'supabase'].includes(flags.client))) {
    throw Error('Use --client sdk or --client supabase with --platform.')
  }
  if (command === 'docs') {
    const result = await (await import('./agent.mjs')).docs(rest[0], rest.slice(1).join(' '))
    return emit(result, result.markdown ?? result.hits.map(h=>h.slug + ' · ' + h.title + '\n' + h.excerpt).join('\n\n'))
  }
  if (flags.platform !== undefined && (!['setup','edit','plan'].includes(command) || !json && !flags.out)) {
    throw Error('Use --platform with setup, edit or plan and either --json or --out FILE.')
  }
  if (command === 'embeddings') {
    if (rest.length !== 1) throw Error('Choose one embedding operation. See docs read search/refresh.')
    const { embeddings } = await import('./worker.mjs')
    const draft = await embeddings(rest[0], flags)
    return emit(draft, draft.sql)
  }
  if (rest.length) throw Error('Use one command at a time.')
  if (command === 'serve') return (await import('./service.mjs')).listen(flags,version)
  if (command === 'mcp') return (await import('./agent.mjs')).serve(version,flags)
  if (command === 'studio') {
    const allowed = ['remote', 'management', 'project', 'agent', 'workdir', 'no-color', 'allow-apply']
    if (Object.keys(flags).some(key => !allowed.includes(key))) {
      throw Error('Use studio with an optional --remote=REF and --allow-apply.')
    }
    return (await import('./bridge.mjs')).studio(flags, mode)
  }
  if (command === 'schema') return emit({sql:catalogSQL},catalogSQL)
  if (['doctor', 'lint', 'export'].includes(command)) {
    const result = await inspectCommand(command, flags)
    if (result.ok === false) process.exitCode = 1
    if (command === 'export') return emit(result, JSON.stringify(result.config, null, 2))
    return emit(result, result.checks.map(c => c.status + '  ' + c.id + (c.hint ? '  ' + c.hint : '')).join('\n') +
      (result.skipped ? '\n\n' + result.sql : ''))
  }
  if (command === 'inspect') {
    const tables = await catalog(flags)
    return emit({ tables }, tables.map(t => safeText('public.' + t.name + (t.outdated ? ' (search needs a rebuild)' : '') + '  ' + t.columns.map(c=>c.name+' ('+c.type+')').join(', '))).join('\n'))
  }
  if (['search','embed','interpret','backfill'].includes(command)) {
    const {run} = await import('./intelligence.mjs')
    return emit(await run(command, flags))
  }
  const operation = ({ plan: 'setup', status: 'info', upgrade: 'edit', deprovision: 'delete' })[command] ?? command
  if (!['setup','edit','delete','info'].includes(operation)) throw Error('Unknown command. Run kizunasearch --help.')
  const result = await execute(operation, flags)
  if (operation === 'info') return emit(result)
  if (json) return emit(result)
  if (result.applied) console.log('Verified ' + command + ' on ' + flags.project + '.')
  else if (flags.out && !result.dryRun) console.log('Created ' + safeText(flags.out) + '. Review the SQL before applying.')
  else process.stdout.write(result.sql)
  if (flags.management) console.error((result.applied ? 'Receipt ' : 'Review digest ') + result.sha256)
  if (flags.platform) {
    const { setup } = result.snippets[0]
    console.log('\nInitialize Supabase · ' + setup.file)
    console.log(setup.note + '\n\n' + setup.source)
    console.log('\nSearch with your existing client\n\n' + result.snippet)
  }
}
main().catch(error => {
  const issue = failure(error, version)
  mode ??= errorMode()
  const explicit = mode.envelope
  const stream = mode.format === 'stream-json'
  const json = mode.format !== 'text'
  if (explicit && json) {
    startStream()
    line({ ...meta, ...(stream && { event: 'result' }), status: 'error', error: issue })
  } else {
    const report = { version, error: issue.message, code: issue.code, next_action: issue.next_action }
    console.error(json ? JSON.stringify(report) : 'KizunaSearch: ' + issue.message)
  }
  process.exitCode = explicit && issue.code !== 'REQUEST_FAILED' ? 2 : 1
})
