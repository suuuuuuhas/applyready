import assert from 'node:assert/strict'
import test from 'node:test'
import handler from '../api/feedback'

test('report API enforces consent, metadata shape, origin and storage confirmation', async () => {
  const oldFetch = globalThis.fetch
  const previousUrl = process.env.APPLYREADY_SUPABASE_URL
  const previousKey = process.env.APPLYREADY_SUPABASE_PUBLISHABLE_KEY
  process.env.APPLYREADY_SUPABASE_URL = 'https://test.supabase.co'
  process.env.APPLYREADY_SUPABASE_PUBLISHABLE_KEY = 'test-publishable-key'
  const valid = { requestId: '12345678-1234-4123-8123-123456789012', packId: 'telangana-epass-fresh-2026-27', targetId: 'epass-photo-max-30kb', packVersion: '1.0.0', reason: 'source_broken', consent: true }
  let calls = 0
  let sent: Record<string, unknown> = {}
  globalThis.fetch = (async (_url: unknown, options: RequestInit) => { calls++; sent = JSON.parse(String(options.body)); return new Response(JSON.stringify(valid.requestId), { status: 200 }) }) as typeof fetch
  async function invoke(body: unknown, method = 'POST', origin = 'https://applyready.test') {
    let response = ''
    const res = { statusCode: 200, setHeader: () => {}, end: (value: string) => { response = value } }
    const req = { method, headers: { host: 'applyready.test', origin, 'content-type': 'application/json' }, body }
    await handler(req as never, res as never)
    return { status: res.statusCode, body: JSON.parse(response) }
  }
  try {
    assert.equal((await invoke({ ...valid, filename: 'private.jpg' })).status, 400)
    assert.equal((await invoke({ ...valid, consent: false })).status, 400)
    assert.equal((await invoke(valid, 'POST', 'https://unrelated.test')).status, 403)
    assert.equal((await invoke(valid, 'GET')).status, 405)
    assert.equal(calls, 0)
    const result = await invoke(valid)
    assert.equal(result.status, 201); assert.equal(result.body.reference, valid.requestId)
    assert.deepEqual(Object.keys(sent).sort(), ['p_app_version','p_pack_id','p_pack_version','p_reason','p_request_id','p_target_id'])
    globalThis.fetch = (async () => new Response(JSON.stringify('wrong-reference'), { status: 200 })) as typeof fetch
    assert.equal((await invoke(valid)).status, 503)
    globalThis.fetch = (async () => new Response('feedback_daily_limit_reached', { status: 400 })) as typeof fetch
    assert.equal((await invoke(valid)).status, 429)
  } finally {
    globalThis.fetch = oldFetch
    if (previousUrl === undefined) delete process.env.APPLYREADY_SUPABASE_URL; else process.env.APPLYREADY_SUPABASE_URL = previousUrl
    if (previousKey === undefined) delete process.env.APPLYREADY_SUPABASE_PUBLISHABLE_KEY; else process.env.APPLYREADY_SUPABASE_PUBLISHABLE_KEY = previousKey
  }
})
