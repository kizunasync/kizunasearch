import { offlineDocs } from './reader.mjs'
import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { management, project } from './management.mjs'
import { pairedProject } from './operator.mjs'

const random = () => randomBytes(32).toString('base64url')
export function bridge({ clientId, secret, port = 64421, operator }) {
  const origin = 'http://127.0.0.1:' + port
  const docs = offlineDocs(origin)
  const redirect = origin + '/connect/callback'
  const sessions = new Map()
  const configured = !operator && !!(clientId && secret)
  const terminal = operator ? pairedProject(operator) : null
  const server = createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; object-src 'none'; base-uri 'self'")
    const end = (status,body) => { res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body)) }
    const go = url => { res.writeHead(303,{Location:url});res.end() }
    if (req.headers.host !== '127.0.0.1:' + port || (req.headers.origin && req.headers.origin !== origin)) return end(403,{})
    try {
      const url = new URL(req.url,origin)
      if (url.origin !== origin) return end(403,{})
      const path = url.pathname
      const sid = req.headers.cookie?.match(/(?:^|; )ks_session=([A-Za-z0-9_-]+)/)?.[1]
      for (const [key,value] of sessions) if (value.until <= Date.now()) sessions.delete(key)
      const session = sessions.get(sid)
      if (path === '/connect/status') {
        return end(200, { configured, connected: !!session?.api, ...terminal?.status(sid) })
      }
      if (terminal && path.startsWith('/connect/')) {
        if (req.method !== 'POST' || req.headers.origin !== origin || url.search) return end(403, {})
        return await terminal.handle(path.slice('/connect/'.length), req, res, sid, end)
      }
      if (path === '/connect/login' && configured && req.method === 'POST' && req.headers.origin === origin) {
        const id = random(), state = random(), verifier = random()
        if (sessions.size >= 32) return end(429,{})
        sessions.set(id, {state,verifier,until:Date.now()+300000})
        res.setHeader('Set-Cookie','ks_session=' + id + '; HttpOnly; SameSite=Lax; Path=/connect; Max-Age=3600')
        const query = new URLSearchParams({client_id:clientId, response_type:'code',redirect_uri:redirect,state,
          code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'})
        return go('https://api.supabase.com/v1/oauth/authorize?' + query)
      }
      if (path === '/connect/callback') {
        const code = url.searchParams.get('code')
        if (!code || !session?.state || session.state !== url.searchParams.get('state')) return end(403,{error:'Authorization expired or cancelled.'})
        sessions.delete(sid)
        const r = await fetch('https://api.supabase.com/v1/oauth/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
          headers:{Authorization:'Basic '+Buffer.from(clientId+':'+secret).toString('base64')},
          body:new URLSearchParams({grant_type:'authorization_code',code,code_verifier:session.verifier,redirect_uri:redirect})})
        if (!r.ok) return end(403,{error:'Supabase denied authorization.'})
        const token = await r.json()
        if (!token.access_token) return end(403,{})
        sessions.set(sid, {api:management(token.access_token),until:Date.now()+Math.min(Number(token.expires_in)||3600,3600)*1000})
        return go('/')
      }
      if (path.startsWith('/connect/')) {
        if (!session?.api || req.method!=='POST' || req.headers.origin!==origin) return end(403,{})
        if (path === '/connect/logout') { sessions.delete(sid); return end(200,{}) }
        if (path === '/connect/projects') return end(200, await session.api.projects())
        if (path === '/connect/tables') return end(200, await session.api.catalog(project(url.searchParams.get('ref'))))
        return end(404,{})
      }
      const file = path === '/' || path === '/studio' ? 'index.html' : path.slice(1)
      if (!/^(index\.html|mark\.svg|assets\/[\w.-]+\.(css|js|woff2))$/.test(file)) {
        if (!['GET','HEAD'].includes(req.method)) return end(405,{})
        const document = await docs(file)
        if (!document) return end(404,{})
        const [type, content] = document
        res.writeHead(200, { 'Content-Type': type + (type.startsWith('text/') ? '; charset=utf-8' : '') })
        return res.end(content)
      }
      const asset = file === 'assets/wasm.js' ? 'wasm.mjs' : 'studio/' + file
      const data = await readFile(new URL(asset, import.meta.url))
      res.writeHead(200, {'Content-Type':{html:'text/html',svg:'image/svg+xml',css:'text/css',js:'text/javascript',woff2:'font/woff2'}[file.split('.').pop()]})
      res.end(data)
    } catch { end(502,{error:'The request failed. Check your connection and project access.'}) }
  })
  return {server,origin}
}
export function studio(flags, mode) {
  const writable = !!flags['allow-apply']
  if (flags.catalog || (flags.management && !flags.project) || (writable && !flags.management)) {
    throw Error('Start Studio with --remote=REF or without a target.')
  }
  if (flags.management && !mode.interactive) {
    throw Error('Pair Studio from an interactive terminal. For agents, use mcp or serve.')
  }
  const operator = flags.management ? { project: flags.project, code: randomBytes(12).toString('base64url'), writable } : null
  const { server, origin } = bridge({
    clientId: process.env.KIZUNASEARCH_CLIENT_ID,
    secret: process.env.KIZUNASEARCH_CLIENT_SECRET,
    operator,
  })
  server.listen(64421, '127.0.0.1', () => {
    console.log('Open ' + origin + ' in your browser. Press Ctrl+C to close Studio.')
    if (operator) {
      console.log('Project ' + operator.project + (writable ? ' · Confirm each change in Studio.' : ' · Read only.'))
      console.log('Enter this one-time code within five minutes: ' + operator.code)
    }
  })
}
