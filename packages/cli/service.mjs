import { createServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'
import { handle } from './agent.mjs'

export function service(flags, version, secret, port = 64422) {
  if (!secret || secret.length<32) throw Error('Set KIZUNASEARCH_API_TOKEN to a random secret of at least 32 characters.')
  const expected = Buffer.from('Bearer ' + secret)
  return createServer({requestTimeout:15000,headersTimeout:10000},async (req,res)=>{
    const send = (code, value) => {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.end(JSON.stringify(value))
    }
    if (req.headers.host !== '127.0.0.1:'+port || req.headers.origin) return send(403,{error:'Local clients only.'})
    const auth = Buffer.from(req.headers.authorization ?? '')
    if (auth.length !== expected.length || !timingSafeEqual(expected,auth)) return send(401,{error:'Unauthorized.'})
    if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415,{error:'Send JSON using POST.'})
    const route = req.url?.match(/^\/v1\/(schema|info|inspect|plan|plan_edit|plan_remove|search|check_project|export_config|preview_index|index-plans|docs_search)$/)
    const reviewed = flags.review && req.url?.match(/^\/v1\/(export_migration|get_index_status|apply_index)$/)
    if (!route && !reviewed) return send(404,{error:'Unknown operation.'})
    try {
      const bytes = []
      let total = 0
      for await (const chunk of req) {
        total += chunk.length
        if (total>65536) return send(413,{error:'Request is larger than 64 KiB.'})
        bytes.push(chunk)
      }
      const input = JSON.parse(Buffer.concat(bytes).toString('utf8'))
      const operation = (route || reviewed)[1]
      const name = operation === 'index-plans' ? 'preview_index' : operation
      const request = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: input } }
      const response = await handle(request, version, flags)
      if (response.error || response.result?.isError) return send(400,{error:response.error?.message ?? response.result.content[0].text})
      send(200,{version,...JSON.parse(response.result.content[0].text)})
    } catch { send(400,{error:'Could not complete this request.'}) }
  })
}

export function listen(flags,version) {
  const server = service(flags,version,process.env.KIZUNASEARCH_API_TOKEN)
  server.listen(64422,'127.0.0.1',()=>console.error('KizunaSearch API listening on http://127.0.0.1:64422/v1/'))
}
