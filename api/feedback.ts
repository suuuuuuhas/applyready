import type { IncomingMessage, ServerResponse } from 'node:http'
import { validateFeedback } from '../src/feedback.js'

type ApiRequest = IncomingMessage & { body?: unknown }
export default async function handler(req: ApiRequest, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  const reply = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)) }
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(405, { error: 'Use POST to submit a reviewed report.' }) }
  const origin = req.headers.origin
  if (origin && origin !== `https://${req.headers.host}` && origin !== `http://${req.headers.host}`) return reply(403, { error: 'Report origin does not match this site.' })
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) return reply(415, { error: 'Expected JSON metadata.' })
  if (Number(req.headers['content-length'] || 0) > 2048) return reply(413, { error: 'Report is too large.' })
  let body = req.body
  if (typeof body === 'string') { if (body.length > 2048) return reply(413, { error: 'Report is too large.' }); try { body = JSON.parse(body) } catch { return reply(400, { error: 'Invalid report.' }) } }
  const report = validateFeedback(body)
  if (!report) return reply(400, { error: 'Only reviewed rule metadata is accepted. No images, filenames or free text.' })
  const url = process.env.APPLYREADY_SUPABASE_URL
  const key = process.env.APPLYREADY_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return reply(503, { error: 'Direct reporting is not configured. You can use the GitHub issue draft instead.' })
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/submit_applyready_report`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_request_id: report.requestId, p_pack_id: report.packId, p_target_id: report.targetId, p_pack_version: report.packVersion, p_reason: report.reason, p_app_version: '0.3.0' }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      const result = await response.text()
      if (result.includes('feedback_daily_limit_reached')) return reply(429, { error: 'The daily report limit has been reached. Please try later or use the GitHub draft.' })
      return reply(503, { error: 'Report could not be saved. Please retry or use the GitHub draft.' })
    }
    const savedId: unknown = await response.json()
    if (savedId !== report.requestId) return reply(503, { error: 'The report could not be confirmed. Retry with the same report reference.' })
    return reply(201, { saved: true, reference: savedId })
  } catch { return reply(503, { error: 'Report could not be confirmed. Please retry or use the GitHub draft.' }) }
}
