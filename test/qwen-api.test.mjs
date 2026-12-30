import assert from 'node:assert/strict'
import test from 'node:test'
import {
  QwenInputError,
  QwenUsageError,
  USAGE_ENDPOINT,
  TARGET_URL,
  buildUsageForm,
  extractSecToken,
  fetchUsage,
  normalizeCookieInput,
  normalizeRefreshInterval,
  parseUsagePayload,
} from '../lib/qwen-api.js'

const metric = (overrides = {}) => ({
  per1MonthPercentage: 0.0125,
  per1MonthUsedCredits: 250,
  per1MonthTotalCredits: 20000,
  per1MonthResetTime: 1800892800000,
  ...overrides,
})

const payload = (data = metric()) => ({
  code: '200',
  successResponse: true,
  data: {
    success: true,
    httpStatus: 200,
    errorCode: '',
    DataV2: {
      ret: ['SUCCESS::ok'],
      data: { success: true, code: 'SUCCESS', msg: 'Success.', data },
    },
  },
})

function fakeConsoleFetch({ html = '<script>window.CONFIG={SEC_TOKEN: "TestToken_1234567890"}</script>', response = payload(), status = 200 } = {}) {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url, init })
    if (url === TARGET_URL) return new Response(html, { status, headers: { 'content-type': 'text/html' } })
    if (url === USAGE_ENDPOINT) return new Response(JSON.stringify(response), { status, headers: { 'content-type': 'application/json' } })
    throw new Error('unexpected URL')
  }
  return { calls, fetchImpl }
}

test('normalizes a raw or prefixed Cookie header and rejects malformed input', () => {
  assert.equal(normalizeCookieInput(' Cookie: sid=abc; theme=dark '), 'sid=abc; theme=dark')
  assert.equal(normalizeCookieInput('a=b; c=d=e'), 'a=b; c=d=e')
  for (const input of ['', 'not-a-cookie', 'sid=abc\r\nX-Injected: yes', 'sid=abc\nX-Injected=yes', 'token=中文', '=value']) {
    assert.throws(() => normalizeCookieInput(input), error => error instanceof QwenInputError && error.code === 'INVALID_COOKIE')
  }
})

test('bounds the refresh interval to whole seconds between 30 and 3600', () => {
  for (const value of [30, 300, 3600]) assert.equal(normalizeRefreshInterval(value), value)
  for (const value of [29, 3601, 30.5, '300', NaN, Infinity, null]) {
    assert.throws(() => normalizeRefreshInterval(value), error => error instanceof QwenInputError && error.code === 'INVALID_INTERVAL')
  }
})

test('extracts the server-rendered token and builds the captured form shape', () => {
  const token = extractSecToken(`<script>window.CONFIG = {\n SEC_TOKEN: "TestToken_1234567890",\n}</script>`)
  assert.equal(token, 'TestToken_1234567890')
  assert.equal(extractSecToken('<script>const SEC_TOKEN = \'singleQuoted_1234\';</script>'), 'singleQuoted_1234')
  assert.equal(extractSecToken('<html>login</html>'), null)
  assert.equal(extractSecToken(null), null)
  const form = new URLSearchParams(buildUsageForm(token))
  assert.equal(form.get('product'), 'sfm_bailian')
  assert.equal(form.get('action'), 'BroadScopeAspnGateway')
  assert.equal(form.get('region'), 'cn-beijing')
  assert.equal(form.get('sec_token'), token)
  const params = JSON.parse(form.get('params'))
  assert.equal(params.Api, 'zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage')
  assert.equal(params.V, '1.0')
  assert.equal(params.Data.cornerstoneParam.productCode, 'p_efm')
  assert.throws(() => buildUsageForm('bad token'), error => error instanceof QwenUsageError && error.code === 'AUTH_EXPIRED')
})

test('parses the nested envelope, preserves decimal precision, and clamps the remaining fraction', () => {
  const parsed = parseUsagePayload(payload(metric({
    per1MonthUsedCredits: 474.275222,
    per1MonthTotalCredits: 20000,
  })), 1234)
  assert.equal(parsed.total, 20000)
  assert.equal(parsed.used, 474.275222)
  assert.ok(Math.abs(parsed.remaining - 19525.724778) < 1e-9)
  assert.ok(Math.abs(parsed.remainingPercent - 97.62862389) < 1e-7)
  assert.equal(parsed.resetAtMs, 1800892800000)
  assert.equal(parsed.fetchedAt, 1234)

  const exhausted = parseUsagePayload(payload(metric({ per1MonthUsedCredits: 25000 })))
  assert.equal(exhausted.remaining, 0)
  assert.equal(exhausted.remainingFraction, 0)
  assert.equal(exhausted.remainingPercent, 0)

  const stringNumbers = parseUsagePayload(payload({
    per1MonthUsedCredits: '0.0',
    per1MonthTotalCredits: '20000.0',
    per1MonthResetTime: '1800892800000',
  }))
  assert.equal(stringNumbers.total, 20000)
  assert.equal(stringNumbers.remainingFraction, 1)
})

test('rejects rejected envelopes, missing metrics, invalid totals, and auth failures', () => {
  assert.throws(() => parseUsagePayload(null), error => error.code === 'SCHEMA_ERROR')
  assert.throws(() => parseUsagePayload({ successResponse: true, data: { success: true, DataV2: { data: { success: true, code: 'SUCCESS', data: {} } } } }), error => error.code === 'SCHEMA_ERROR')
  assert.throws(() => parseUsagePayload(payload(metric({ per1MonthTotalCredits: 0 }))), error => error.code === 'SCHEMA_ERROR')
  assert.throws(() => parseUsagePayload(payload(metric({ per1MonthUsedCredits: -1 }))), error => error.code === 'SCHEMA_ERROR')
  const rejected = payload()
  rejected.successResponse = false
  rejected.data.success = false
  rejected.data.errorCode = 'InvalidSession'
  assert.throws(() => parseUsagePayload(rejected), error => error.code === 'AUTH_EXPIRED')
  const generic = payload()
  generic.successResponse = false
  generic.data.success = false
  generic.data.errorCode = 'InternalBusinessError'
  assert.throws(() => parseUsagePayload(generic), error => error.code === 'UPSTREAM_REJECTED' && error.retryable)
})

test('full adapter flow obtains a fresh token with the saved Cookie and posts it to the usage endpoint', async () => {
  const { calls, fetchImpl } = fakeConsoleFetch()
  const result = await fetchUsage({ cookie: 'sid=demo; theme=dark', fetchImpl, now: () => 987654 })
  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, TARGET_URL)
  assert.equal(calls[0].init.method, 'GET')
  assert.equal(calls[0].init.redirect, 'manual')
  assert.equal(calls[0].init.headers.Cookie, 'sid=demo; theme=dark')
  assert.equal(calls[1].url, USAGE_ENDPOINT)
  assert.equal(calls[1].init.method, 'POST')
  assert.equal(calls[1].init.headers.Cookie, 'sid=demo; theme=dark')
  assert.equal(calls[1].init.headers.Origin, 'https://platform.qianwenai.com')
  assert.equal(new URLSearchParams(calls[1].init.body).get('sec_token'), 'TestToken_1234567890')
  assert.equal(result.total, 20000)
  assert.equal(result.remaining, 19750)
  assert.equal(result.fetchedAt, 987654)
})

test('adapter classifies login redirects, missing tokens, HTTP failures, invalid JSON, and network faults', async () => {
  const redirected = async () => new Response('', { status: 302, headers: { location: 'https://account.qianwenai.com/login' } })
  await assert.rejects(fetchUsage({ cookie: 'sid=x', fetchImpl: redirected }), error => error.code === 'AUTH_EXPIRED' && !error.retryable)

  const noToken = fakeConsoleFetch({ html: '<html><title>登录</title></html>' })
  await assert.rejects(fetchUsage({ cookie: 'sid=x', fetchImpl: noToken.fetchImpl }), error => error.code === 'AUTH_EXPIRED')
  assert.equal(noToken.calls.length, 1)

  const unavailable = async url => url === TARGET_URL ? new Response('<script>SEC_TOKEN: "TestToken_1234567890"</script>', { status: 200 }) : new Response('gateway down', { status: 502 })
  await assert.rejects(fetchUsage({ cookie: 'sid=x', fetchImpl: unavailable }), error => error.code === 'UPSTREAM_UNAVAILABLE' && error.retryable)

  const invalidJson = async url => url === TARGET_URL ? new Response('<script>SEC_TOKEN: "TestToken_1234567890"</script>', { status: 200 }) : new Response('<html>gateway page</html>', { status: 200 })
  await assert.rejects(fetchUsage({ cookie: 'sid=x', fetchImpl: invalidJson }), error => error.code === 'SCHEMA_ERROR' && error.retryable)

  const network = async () => { throw new TypeError('fetch failed') }
  await assert.rejects(fetchUsage({ cookie: 'sid=x', fetchImpl: network }), error => error.code === 'NETWORK' && error.retryable && error.message === 'NETWORK')
})

test('adapter aborts a hung request and reports TIMEOUT', async () => {
  const hung = (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  })
  await assert.rejects(fetchUsage({ cookie: 'sid=x', fetchImpl: hung, timeoutMs: 15 }), error => error.code === 'TIMEOUT' && error.retryable)
})
