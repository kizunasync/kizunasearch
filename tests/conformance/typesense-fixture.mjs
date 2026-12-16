import { plan } from '../../packages/cli/planner.mjs'

export const companyFields = ['ragione_sociale', 'partita_iva', 'codice_fiscale', 'id_search']
export const companyPickerFields = [...companyFields, 'sdi']
export const companyDetailFields = [...companyPickerFields, 'pec']
export const invoiceFields = [
  'numero', 'controparte_denominazione', 'controparte_partita_iva', 'controparte_codice_fiscale', 'causale',
  'id_search', 'creditore_id_search', 'numeri_pratica', 'fallimenti_codici_rg', 'fallimenti_denominazioni',
  'collaboratore_denominazione',
]
export const invoiceFilters = {
  direzione: 'string', stato: 'string', compenso: 'bool', in_recupero: 'bool', scadenza_prossima_yyyymmdd: 'int32',
}
const invoiceArrays = {
  numeri_pratica: 'string[]', fallimenti_codici_rg: 'string[]', fallimenti_denominazioni: 'string[]',
}
export const invoiceTextSamples = {
  numero: 'INV11', controparte_denominazione: 'FixtureControparte', controparte_partita_iva: '99000011',
  controparte_codice_fiscale: 'FIXTURE11', causale: 'FixtureCausale', id_search: 'fattura11',
  creditore_id_search: 'creditore11', numeri_pratica: 'FixturePratica', fallimenti_codici_rg: 'FixtureRG',
  fallimenti_denominazioni: 'FixtureFallimento', collaboratore_denominazione: 'FixtureCollaboratore',
}
export const monitoringFields = ['azienda_ragione_sociale', 'azienda_codice_fiscale', 'azienda_partita_iva']
export const registryFields = ['first_name', 'last_name', 'company', 'office']
export const accountantCollections = ['fatture', 'collaboratori', 'creditori']
export const staffCollections = [
  'aziende', 'fatture', 'monitoring_monitoraggi', 'collaboratori', 'creditori', 'fallimenti',
  'monitoring_aziende', 'monitoring_aziende_monitorate',
]
export const invoiceLinks = ['fatture_collaboratori', 'fatture_creditori_fallimenti']

const strings = names => Object.fromEntries(names.map(name => [name, 'string']))
const row = (id, owner, fields, deleted = false) => ({
  id: String(id), accessible_to_user_ids: [owner], is_soft_deleted: deleted, ...fields,
})
const invoice = (id, owner, direction, state, fee, recovery, due, extra = {}) => row(id, owner, {
  numero: 'INV' + id, controparte_denominazione: 'Alfa', causale: 'Consulenza',
  creditore_id_search: 'creditore' + id, direzione: direction, stato: state, compenso: fee,
  in_recupero: recovery, scadenza_prossima_yyyymmdd: due, ...extra,
})
const scopedNames = () => [row(1, 'alice', { name: 'Aurora' }), row(2, 'bob', { name: 'Aurora' }),
  row(3, 'all', { name: 'Aurora' })]

export const collections = {
  aziende: {
    fields: strings(companyDetailFields),
    rows: [
      row(1, 'alice', { ragione_sociale: 'Alfa', partita_iva: '990011', codice_fiscale: 'ALFA001',
        id_search: 'azienda1', pec: 'certalpha@example.invalid', sdi: 'sdialpha' }),
      row(2, 'bob', { ragione_sociale: 'Beta', partita_iva: '990022', codice_fiscale: 'BETA002',
        id_search: 'azienda2', pec: 'certbeta@example.invalid', sdi: 'sdibeta' }),
      row(3, 'all', { ragione_sociale: 'Alfa Comune', id_search: 'azienda3' }),
      row(4, 'alice', { ragione_sociale: 'Alfa Archivio', pec: 'certarchivio@example.invalid' }, true),
      row(5, 'alice', { ragione_sociale: 'Caffè Aurora' }),
    ],
  },
  fatture: {
    fields: { ...strings(invoiceFields), ...invoiceArrays, ...invoiceFilters, saldata: 'int32' },
    rows: [
      invoice(11, 'alice', 'attiva', 'emessa', false, false, 20261215, {
        ...invoiceTextSamples,
        controparte_denominazione: 'Alfa ' + invoiceTextSamples.controparte_denominazione,
        numeri_pratica: [invoiceTextSamples.numeri_pratica],
        fallimenti_codici_rg: [invoiceTextSamples.fallimenti_codici_rg],
        fallimenti_denominazioni: [invoiceTextSamples.fallimenti_denominazioni],
      }),
      invoice(12, 'bob', 'attiva', 'emessa', false, true, 20261216),
      invoice(13, 'alice', 'passiva', 'ricevuta', false, true, 20261217),
      invoice(14, 'alice', 'passiva', 'ricevuta', true, false, 20261214),
      invoice(15, 'alice', 'attiva', 'bozza', false, false, 20261213),
      invoice(16, 'alice', 'attiva', 'legacy', false, false, 20261212),
      invoice(17, 'all', 'attiva', 'emessa', false, false, null),
      invoice(18, 'bob', 'passiva', 'ricevuta', false, false, 20261218, { is_soft_deleted: true }),
      invoice(19, 'alice', 'attiva', 'emessa', false, false, 20261219, { causale: 'SoloFiltro' }),
    ],
  },
  monitoring_monitoraggi: {
    fields: { ...strings(monitoringFields), tipo_monitoraggio: 'string' },
    rows: [
      row(21, 'alice', { azienda_ragione_sociale: 'Alfa', azienda_codice_fiscale: 'ALFA001',
        azienda_partita_iva: '990011', tipo_monitoraggio: 'modifica_curatore' }),
      row(22, 'alice', { azienda_ragione_sociale: 'Alfa', azienda_codice_fiscale: 'ALFA001',
        azienda_partita_iva: '990011', tipo_monitoraggio: 'aggiornamento_anagrafica' }),
      row(23, 'bob', { azienda_ragione_sociale: 'Alfa', azienda_codice_fiscale: 'ALFA001',
        azienda_partita_iva: '990011', tipo_monitoraggio: 'modifica_curatore' }),
      row(24, 'alice', { azienda_ragione_sociale: 'Alfa', azienda_codice_fiscale: 'ALFA001',
        azienda_partita_iva: '990011', tipo_monitoraggio: 'modifica_curatore' }, true),
    ],
  },
  creditori: { fields: { name: 'string' }, rows: scopedNames() },
  collaboratori: { fields: { name: 'string' }, rows: scopedNames() },
  fallimenti: { fields: { name: 'string' }, rows: scopedNames() },
  monitoring_aziende: { fields: { name: 'string' }, rows: scopedNames() },
  monitoring_aziende_monitorate: { fields: { name: 'string' }, rows: scopedNames() },
  fatture_collaboratori: { fields: { name: 'string' }, rows: [row(90, 'all', { name: 'INV11' })] },
  fatture_creditori_fallimenti: { fields: { name: 'string' }, rows: [row(91, 'all', { name: 'INV11' })] },
  registry: {
    fields: strings(registryFields),
    rows: [
      row(41, 'all', { company: 'Acme S.R.L.' }),
      row(42, 'all', { company: 'Acme S.r.l.' }),
      row(43, 'all', { company: 'Acme SRL' }),
      row(44, 'all', { company: 'Acme srl' }),
      row(45, 'all', { first_name: 'Ada', last_name: 'Neri', company: 'Sartori SpA' }),
      row(46, 'all', { first_name: 'Ada', last_name: 'Bianchi', office: 'Santa Lucia Vecchia' }),
      row(47, 'all', { first_name: 'Livia', last_name: 'Morandini', office: 'Santa Lucia Vecchia' }),
      row(48, 'all', { first_name: 'Livia', last_name: 'Fiore' }),
      row(49, 'all', { first_name: 'Elena', last_name: 'Sartori' }),
      row(50, 'all', { first_name: 'Anna', last_name: 'Rossi' }),
      row(51, 'all', { first_name: 'Anna', last_name: 'Rossini' }),
      row(52, 'all', { first_name: 'Paolo', last_name: 'Rosso' }),
      row(53, 'all', { first_name: 'Annalisa', last_name: 'Rossetti' }),
      row(54, 'all', { first_name: 'Rita', last_name: "D'Amico", company: 'Anna-Maria Lab s.n.c.' }),
      row(55, 'all', { first_name: 'Sara', last_name: 'Mancini' }),
    ],
  },
  relevance: {
    fields: { name: 'string', subtitle: 'string', priority: 'int32' },
    rows: [
      row(31, 'all', { name: 'Wireless Headphones', subtitle: 'Audio', priority: 4 }),
      row(32, 'all', { name: 'Wireless Speaker', subtitle: 'Audio', priority: 3 }),
      row(33, 'all', { name: 'Studio Headphones', subtitle: 'Audio', priority: 2 }),
      row(34, 'all', { name: 'Wireless', subtitle: 'Headphones', priority: 1 }),
      row(35, 'bob', { name: 'Wireless Headphones', subtitle: 'Private', priority: 5 }),
      row(36, 'all', { name: 'Caffè Sole', subtitle: 'Torino', priority: 6 }),
      row(37, 'all', { name: 'Studio Hdphones', subtitle: 'Archive', priority: 7 }),
    ],
  },
}

const pgType = { string: 'text', int32: 'int4', bool: 'bool', 'string[]': 'text[]' }
export const aclField = 'accessible_to_user_ids'
export const deletedField = 'is_soft_deleted'
export const fieldsWithScope = fields => ({ ...fields, [aclField]: 'string[]', [deletedField]: 'bool' })

export const invoicePlan = {
  table: 'fatture', key: 'id', search: [...invoiceFields, ...Object.keys(invoiceFilters)],
  types: Object.fromEntries(Object.entries({ ...invoiceArrays, ...invoiceFilters }).map(([key, kind]) => [key, pgType[kind]])),
  return: ['numero', 'causale', 'stato', 'direzione', 'scadenza_prossima_yyyymmdd'],
  filters: true, where: { [deletedField]: false },
}

function fixtureTable(source, table, search, options = {}) {
  const { fields, rows } = collections[source]
  const claims = "current_setting('request.jwt.claims', true)::jsonb"
  const { details = false, includeDeleted = false, returnFields = search, ...settings } = options
  const columns = [...new Set([...search, ...returnFields])]
  const schema = fieldsWithScope(Object.fromEntries(columns.map(name => [name, fields[name]])))
  const enabledForAccountant = accountantCollections.includes(source)
  const columnSQL = Object.entries(schema).map(([name, type]) => name + ' ' + pgType[type]).join(', ')
  const input = JSON.stringify(rows).replaceAll("'", "''")
  const config = {
    table, key: 'id', search, return: returnFields,
    types: Object.fromEntries(search.map(name => [name, pgType[schema[name]]])),
    ...(!includeDeleted && { where: { [deletedField]: false } }), ...settings,
  }
  return `
    create table public.${table}(id integer primary key, ${columnSQL});
    insert into public.${table} select * from jsonb_populate_recordset(null::public.${table}, '${input}');
    alter table public.${table} enable row level security;
    revoke all on public.${table} from public, anon, authenticated;
    grant select (id, tableoid, ctid, ${[...columns, deletedField].join(', ')}) on public.${table} to authenticated;
    create policy visible_rows on public.${table} for select to authenticated using (
      ((${claims}->>'app_role' = 'accountant' and ${enabledForAccountant})
        or (${claims}->>'app_role' = 'staff'
          and (${claims}->>'actor' = any(${aclField}) or 'all' = any(${aclField}))))
      ${details ? " and (" + claims + "->>'company_details')::boolean is true" : ''}
    );
    ${plan(config).sql}
  `
}

export function fixtureSQL() {
  return [
    fixtureTable('aziende', 'aziende', companyFields),
    fixtureTable('aziende', 'aziende_picker', companyPickerFields),
    fixtureTable('aziende', 'aziende_details', companyDetailFields, { details: true }),
    fixtureTable('fatture', 'fatture', invoicePlan.search, { returnFields: invoicePlan.return, filters: true }),
    fixtureTable('fatture', 'fatture_scope', invoicePlan.search,
      { returnFields: invoicePlan.return, filters: true, includeDeleted: true }),
    fixtureTable('monitoring_monitoraggi', 'monitoring_monitoraggi',
      [...monitoringFields, 'tipo_monitoraggio'], { filters: true }),
    fixtureTable('relevance', 'relevance', ['name', 'subtitle', 'priority'],
      { filters: true, returnFields: ['name', 'subtitle', 'priority'], weights: { name: 5 } }),
    fixtureTable('registry', 'registry', registryFields),
    ...staffCollections.slice(3).map(name => fixtureTable(name, name, ['name'])),
  ].join('\n')
}
