import * as ui from '@clack/prompts'
import { spawnSync } from 'node:child_process'
import { catalogSQL, fromCatalog, inspect, fieldType, isGeography, isVector } from './planner.mjs'
import { management, safeText } from './management.mjs'
import { catalog, prepare, save, parseTuning } from './commands.mjs'

import { refreshPlan } from './refresh.mjs'
import { selfHosted } from './session.mjs'
import { connection } from './connections.mjs'
import { applyWithReceipt } from './operations.mjs'

const cancel = Symbol()
const ask = async prompt => {
  const response = await prompt
  if (ui.isCancel(response)) throw cancel
  return response
}
const pick = (message, options) => ask(ui.select({ message, options: Object.entries(options).map(([value,label]) => ({value,label})) }))
const option = value => ({ value, label: safeText(value) })
const text = (message, defaultValue) => ask(ui.text({message, defaultValue, placeholder: defaultValue, validate: value => {
  if (!value?.trim() && !defaultValue) return 'Enter a value.'
}}))
const clean = object => JSON.parse(JSON.stringify(object), (_, value) => typeof value === 'string' ? safeText(value) : value)
const copy = value => {
  const [cmd,...args] = process.platform === 'darwin' ? ['pbcopy'] : process.platform === 'win32' ? ['clip.exe'] :
    process.env.WAYLAND_DISPLAY ? ['wl-copy'] : ['xclip','-selection','clipboard']
  return spawnSync(cmd, args, {input:value, timeout:3000}).status === 0
}

async function connect(flags) {
  if (flags.catalog) return { tables: await catalog(flags) }
  if (selfHosted(flags.project)) {
    const client = connection(flags.project)
    return { client, ref: flags.project, tables: await client.catalog(flags.project) }
  }
  const mode = flags.management ? 'managed' : await pick('How do you want to connect?', {
    managed: 'Supabase account · choose a project with an access token',
    sql: 'SQL Editor · copy the query and paste the result',
    api: 'Project URL · read the Data API schema',
    file: 'Open a saved schema file'
  })
  if (mode === 'managed') {
    const client = management(process.env.SUPABASE_ACCESS_TOKEN || await ask(ui.password({ message: 'Supabase personal access token' })))
    let ref = flags.project
    if (!ref) {
      const projects = await client.projects()
      if (!projects.length) throw Error('This token has no accessible projects.')
      ref = await ask(ui.autocomplete({ message:'Select a project', options: projects.map(p => ({ value:p.ref, label:p.name, hint:p.ref })) }))
    }
    return { client, ref, tables: await client.catalog(ref) }
  }
  if (mode === 'api') {
    const url = process.env.SUPABASE_URL || await text('Project URL')
    const key = process.env.SUPABASE_PUBLISHABLE_KEY || await ask(ui.password({message:'Publishable key'}))
    return { tables:await inspect(url,key) }
  }
  if (mode === 'file') return { tables: await catalog({catalog:await text('Schema JSON file')}) }
  const copied = await ask(ui.confirm({message:'Copy the read-only schema query to your clipboard?'})) && copy(catalogSQL)
  if (!copied) console.log(catalogSQL)
  ui.log.step('Run the query in your project’s Supabase SQL Editor. Copy the tables cell or the JSON result.')
  const parse = s => fromCatalog(JSON.parse(s))
  const value = await ask(ui.multiline({message:'Paste Tables JSON and press Enter twice',validate: s => {
    try { parse(s) } catch { return 'Paste the complete JSON result, including the brackets.' }
  }}))
  return {tables:parse(value)}
}

async function askTuning(current, flags) {
  const cliTuning = flags?.tuning
  const installedText = current?.tuning === undefined ? '' : JSON.stringify(current.tuning)
  const initial = cliTuning !== undefined ? cliTuning : installedText
  const entered = await ask(ui.text({
    message: 'Search tuning JSON. Leave blank to keep the current settings, or enter off to remove them.',
    initialValue: initial,
    placeholder: 'JSON or off',
    validate: value => {
      const text = (value ?? '').trim()
      if (!text || text === 'off' || text === initial.trim()) return
      try { parseTuning(text) } catch (error) { return error.message }
    },
  }))
  const text = (entered ?? '').trim()
  if (text === 'off') return 'off'
  if (cliTuning !== undefined && (!text || text === initial.trim())) return cliTuning
  if (!text || text === initial.trim()) return
  return text
}

async function configure(table, flags = {}) {
  const current = table.installed
  const cols = table.columns.filter(c => /^[a-z][a-z0-9_]{0,47}$/.test(c.name))
  const searchable = cols.filter(c => fieldType(c.type))
  if (!searchable.length) throw Error('This table has no supported search columns.')
  const key = table.key || await ask(ui.autocomplete({ message:'Single primary key', options:cols.map(c => option(c.name)) }))
  const search = await ask(ui.multiselect({ maxItems:10,
    message:'Search these columns', required:true, initialValues:current?.search,
    options:searchable.map(c => ({...option(c.name),hint:fieldType(c.type).label}))
  }))
  const fields = await ask(ui.multiselect({ maxItems:10,
    message:'Include these values in results. The primary key is always available as id.',
    required:false, initialValues:current?.return ?? search.filter(n => n !== key),
    options:cols.map(c => ({...option(c.name),hint:safeText(c.type)}))
  }))
  const roles = await ask(ui.multiselect({message:'Who can call the function under existing row policies?',
    options:[{value:'authenticated',label:'Signed-in users'},{value:'anon',label:'Visitors'}],
    initialValues:current?.roles ?? ['authenticated'],required:true}))
  const settings = {key, search:search.join(','), return:fields.join(','), roles:roles.join(',')}
  if (search.length > 1 && await ask(ui.confirm({
    message:'Give some search columns more weight?', initialValue:!!current?.weights,
  }))) {
    const fields = []
    for (const name of search) {
      const weight = await ask(ui.text({
        message:'Weight for ' + name + ' (1–100)', initialValue:String(Object.hasOwn(current?.weights ?? {}, name) ? current.weights[name] : 1),
        validate:value => /^[1-9][0-9]?$|^100$/.test(value) ? undefined : 'Enter a whole number from 1 to 100.',
      }))
      fields.push(name + ':' + weight)
    }
    settings.weights = fields.join(',')
  } else settings.weights = 'off'
  const booleans = cols.filter(c => fieldType(c.type)?.type === 'bool')
  if (booleans.length && await ask(ui.confirm({
    message:'Apply fixed filters to every search?', initialValue:!!current?.where,
  }))) {
    const required = await ask(ui.multiselect({
      message:'Which flags must match?', required:true, maxItems:10,
      options:booleans.map(c => option(c.name)), initialValues:Object.keys(current?.where ?? {}),
    }))
    const conditions = []
    for (const name of required) {
      const expected = await ask(ui.select({
        message:'Required value for ' + name, options:[option('true'), option('false')],
        initialValue:String(current?.where?.[name] ?? true),
      }))
      conditions.push(name + ':' + expected)
    }
    settings.where = conditions.join(',')
  } else if (booleans.length) settings.where = 'off'
  if (await ask(ui.confirm({message:'Configure partial words, location, vectors, filters or tuning?',initialValue:false}))) {
    for (const [name, matches] of [['geo', isGeography], ['vector', isVector]]) {
      const found = cols.filter(c => matches(c.type))
      if (found.length || current?.[name]) settings[name] = await ask(ui.select({message:name === 'geo' ? 'Location' : 'Embeddings',
        options:[{value:'off',label:'Off'},...found.map(c=>option(c.name))], initialValue:current?.[name] ?? 'off'}))
    }
    for (const name of ['filters','proximity','fragments']) {
      const selected = await ask(ui.confirm({message:name === 'filters' ? 'Let the app set filters on each request?' : name === 'fragments' ? 'Match partial words on short labels? This can scan rows.' : 'Enable word proximity?',initialValue:current?.[name] ?? false}))
      settings[selected ? name : 'no-' + name] = true
    }
    const chosen = await askTuning(current, flags)
    if (chosen !== undefined) settings.tuning = chosen
  } else if (flags.tuning !== undefined) settings.tuning = flags.tuning
  return settings
}

async function previewRefresh(config) {
  const operation = await pick('Embedding refresh', {
    status: 'Count current, pending, failed and excluded rows',
    backfill: 'Export pending jobs',
    retry: 'Retry failed jobs',
    setup: 'Start a generation on an empty vector column',
    detach: 'Stop refreshing this column',
    back: 'Back',
  })
  if (operation === 'back') return
  const words = config.search.filter(c => ['text','varchar'].includes(config.types[c]) && c !== config.key)
  if (!words.length) throw Error('Choose an indexed text field before setting up refresh.')
  const field = await pick('Text to embed', Object.fromEntries(words.map(c => [c, c])))
  const options = { operation, field }
  if (operation === 'setup') {
    options.model = await text('Installed Ollama name and tag')
    options.revision = await text('Model digest from the local Ollama model list')
    const flags = config.search.filter(c => config.types[c] === 'bool')
    if (flags.length) {
      const eligible = await pick('Which rows can be embedded?', {
        '': 'All rows with text', ...Object.fromEntries(flags.map(c => [c, c + ' is true'])),
      })
      if (eligible) options.eligible = eligible
    }
  }
  if (['backfill','retry'].includes(operation)) options.limit = Number(await text('Batch size (1 to 100)', '25'))
  const { sql } = refreshPlan(config, options)
  console.log(sql)
  const next = await pick('Review this SQL before running it as the table owner', {
    save:'Save SQL', copy:'Copy SQL', back:'Discard this draft',
  })
  if (next === 'save') {
    await save(await text('New file path', 'embeddings-' + operation + '.sql'), sql)
    ui.log.success('Saved the draft.')
  } else if (next === 'copy') {
    ui.log.info(copy(sql) ? 'Copied SQL.' : 'Copy the SQL printed above.')
  }
}

export async function terminal(flags, version) {
  ui.intro('KizunaSearch ' + version)
  try {
    const session = await connect(flags)
    while (true) {
      const name = await ask(ui.autocomplete({message:'Choose a public table', options:session.tables.map(t => ({
        ...option(t.name),hint:t.installed ? (t.outdated ? 'Search needs a rebuild' : 'Search installed') : t.rls === false ? 'RLS off' : t.columns.length + ' columns'
      }))}))
      const table = session.tables.find(t => t.name === name)
      const op = await pick('public.' + safeText(name), {
        ...(table.installed ? {edit:'Edit search',delete:'Remove search'} : {setup:'Set up search'}),
        ...(table.installed?.vector ? { embeddings:'Manage embedding refresh' } : {}),
        info:'Show table and search settings', back:'Choose another table', quit:'Exit'
      })
      if (op === 'quit') break
      if (op === 'back') continue
      if (op === 'embeddings') {
        await previewRefresh(table.installed)
      } else if (op === 'info') {
        ui.note(JSON.stringify(clean(prepare(op, {}, table)),null,2),'Table details')
      } else {
        const settings = op === 'delete' ? {} : await configure(table, flags)
        const result = prepare(op, settings, table)
        console.log(result.sql)
        const changes = [
          ['Search added', result.diff.indexed], ['Search removed', result.diff.unindexed],
          ['Results added', result.diff.returnAdded], ['Results removed', result.diff.returnRemoved],
        ].filter(([, names]) => names.length)
        if (changes.length) ui.note(changes.map(([label, names]) => label + ' · ' + names.join(', ')).join('\n'), 'Field changes')
        const choice = await pick('Review the migration above', {
          save:'Save SQL to a new file',config:'Save the configuration',copy:'Copy SQL',
          ...(session.client ? {apply:'Apply to ' + session.ref} : {}),back:'Discard this draft'
        })
        if (choice === 'apply') {
          const confirm = await text('Type ' + session.ref + ' to ' + op + ' search on public.' + name)
          const receipt = await applyWithReceipt(session.client, session.ref, table, result, confirm)
          ui.log.info('Operation ' + receipt)
          session.tables = await session.client.catalog(session.ref)
          ui.log.success('Verified the updated schema.')
        } else if (choice === 'copy') {
          ui.log.info(copy(result.sql) ? 'Copied SQL.' : 'Copy the SQL printed above.')
        } else if (choice !== 'back') {
          const config = choice === 'config'
          await save(await text('New file path', config ? 'kizunasearch.json' : result.rpc + '.sql'),
            config ? JSON.stringify(result.config,null,2) + '\n' : result.sql)
          ui.log.success('Saved the file. Your database is unchanged.')
        }
      }
      if (!await ask(ui.confirm({message:'Choose another table?',initialValue:false}))) break
    }
    ui.outro('Session closed.')
  } catch (error) {
    if (error !== cancel) throw error
    ui.cancel('Cancelled.')
    process.exitCode = 130
  }
}
