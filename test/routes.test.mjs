import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import { PUBLIC_ROUTE_PREFIX } from '../lib/controller.js'
import { QwenInputError } from '../lib/qwen-api.js'
import { createQwenUsageHandler } from '../lib/routes.js'

const HOST = '127.0.0.1:5420'
const ORIGIN = 'http://127.0.0.1:5420'
const state = () => ({ revision: 7, ready: true, configured: true, refreshing: false, data: { remainingFraction: 0.9 }, error: null, settings: { refreshIntervalSeconds: 300 } })

function harness(overrides = {}) {
  const calls = { refresh: 0, settings: [] }
  const controller = {
    snapshot: () => state(),
    requestRefresh: async () => { calls.refresh += 1; return state() },
    updateSettings: async body => { calls.settings.push(body); return state() },
    ...overrides,
  }
  const handler = createQwenUsageHandler(controller)
  async function request(method, path, { headers = {}, body } = {}) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(body)])
    req.method = method
    req.url = `${PUBLIC_ROUTE_PREFIX}${path}`
    req.headers = { host: HOST, ...headers }
    const result = { status: 0, headers: {}, text: '' }
    const res = {
      writeHead(status, responseHeaders) { result.status = status; result.headers = responseHeaders },
      end(chunk) { result.text += chunk === undefined ? '' : String(chunk) },
    }
    await handler(req, res)
    return { ...result, json: result.text === '' ? null : JSON.parse(result.text) }
  }
  return { calls, request }
}

const postHeaders = { 'x-dsh-qwen-usage': '1', origin: ORIGIN, 'content-type': 'application/json' }

test('state route returns the public snapshot with no-store headers', async () => {
  const h = harness()
  const response = await h.request('GET', '/state')
  assert.equal(response.status, 200)
  assert.equal(response.json.ok, true)
  assert.equal(response.json.state.revision, 7)
  assert.equal(response.headers['Cache-Control'], 'no-store')
  assert.equal(response.headers['X-Content-Type-Options'], 'nosniff')
  assert.equal('set-cookie' in response.headers, false)
})

test('mutation routes require the custom header and same-origin Origin', async () => {
  const h = harness()
  assert.equal((await h.request('POST', '/refresh')).status, 403)
  assert.equal((await h.request('POST', '/refresh', { headers: { 'x-dsh-qwen-usage': '1', origin: 'http://evil.example' } })).status, 403)
  assert.equal(h.calls.refresh, 0)
  const allowed = await h.request('POST', '/refresh', { headers: { 'x-dsh-qwen-usage': '1', origin: ORIGIN } })
  assert.equal(allowed.status, 200)
  assert.equal(allowed.json.ok, true)
  assert.equal(h.calls.refresh, 1)

  const hostCase = await h.request('POST', '/refresh', {
    headers: { 'x-dsh-qwen-usage': '1', origin: 'http://localhost:5420', host: 'LOCALHOST:5420' },
  })
  assert.equal(hostCase.status, 200)
  assert.equal(h.calls.refresh, 2)
})

test('settings route forwards only parsed JSON and reports validation failures without a server error', async () => {
  const h = harness()
  const ok = await h.request('POST', '/settings', { headers: postHeaders, body: JSON.stringify({ refreshIntervalSeconds: 60 }) })
  assert.equal(ok.status, 200)
  assert.deepEqual(h.calls.settings.at(-1), { refreshIntervalSeconds: 60 })

  assert.equal((await h.request('POST', '/settings', { headers: postHeaders, body: '{bad json' })).json.error.code, 'INVALID_BODY')
  assert.equal((await h.request('POST', '/settings', { headers: postHeaders, body: '[]' })).json.error.code, 'INVALID_BODY')
  const rejecting = harness({ updateSettings: async () => { throw new QwenInputError('INVALID_INTERVAL', 'refreshIntervalSeconds') } })
  const rejected = await rejecting.request('POST', '/settings', { headers: postHeaders, body: JSON.stringify({ refreshIntervalSeconds: 9999 }) })
  assert.equal(rejected.status, 400)
  assert.deepEqual(rejected.json, { ok: false, error: { code: 'INVALID_INTERVAL', field: 'refreshIntervalSeconds' } })
  assert.equal(JSON.stringify(rejected.json).includes('9999'), false)
})

test('oversized or unknown requests fail with bounded generic errors', async () => {
  const h = harness()
  const large = await h.request('POST', '/settings', { headers: postHeaders, body: JSON.stringify({ cookie: 'a=' + 'x'.repeat(33 * 1024) }) })
  assert.equal(large.status, 413)
  assert.equal(large.json.error.code, 'BODY_TOO_LARGE')
  assert.equal((await h.request('GET', '/missing')).status, 404)
  assert.equal((await h.request('POST', '/state', { headers: postHeaders })).status, 405)
  assert.equal((await h.request('DELETE', '/refresh', { headers: postHeaders })).status, 405)
  const unexpected = harness({ snapshot: () => { throw new Error('secret detail') } })
  const failed = await unexpected.request('GET', '/state')
  assert.equal(failed.status, 500)
  assert.deepEqual(failed.json, { ok: false, error: { code: 'HOST_ERROR' } })
})
