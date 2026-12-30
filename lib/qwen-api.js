/** Qianwen Token Plan personal usage adapter. Host-only; never imported by the browser bundle. */

export const TARGET_URL = 'https://platform.qianwenai.com/home/analytics/token-plan/individual?region=cn-beijing'
export const CONSOLE_ORIGIN = 'https://platform.qianwenai.com'
export const USAGE_ENDPOINT = 'https://cn-beijing-cs-data.qianwenai.com/data/api.json?product=sfm_bailian&action=BroadScopeAspnGateway&api=zeldaHttp.apikeyMgr.%2Ftokenplan%2Fpersonal%2Fapi%2Fv2%2Fusage'
export const REGION = 'cn-beijing'
export const DEFAULT_REFRESH_INTERVAL_SECONDS = 300
export const MIN_REFRESH_INTERVAL_SECONDS = 30
export const MAX_REFRESH_INTERVAL_SECONDS = 3600

const API_NAME = 'zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage'
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
const RETRYABLE = new Set(['TIMEOUT', 'NETWORK', 'UPSTREAM_UNAVAILABLE', 'UPSTREAM_REJECTED', 'SCHEMA_ERROR'])
const AUTH_PATTERN = /AUTH|LOGIN|TOKEN|SESSION|TICKET|UNAUTH|FORBIDDEN|PERMISSION|CERT|ACCOUNT.*INVALID/i

/** Recoverable input validation failure raised before anything is persisted. */
export class QwenInputError extends Error {
  constructor(code, field) {
    super(code)
    this.name = 'QwenInputError'
    this.code = code
    this.field = field
  }
}

/** Sanitized upstream failure. The route layer exposes only the code, never a response body or headers. */
export class QwenUsageError extends Error {
  constructor(code, options = {}) {
    super(code, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'QwenUsageError'
    this.code = code
    this.retryable = RETRYABLE.has(code)
  }
}

/** Accept a raw Cookie header (optionally prefixed with "Cookie:"). */
export function normalizeCookieInput(raw) {
  if (typeof raw !== 'string') throw new QwenInputError('INVALID_COOKIE', 'cookie')
  const value = raw.trim().replace(/^cookie\s*:\s*/i, '')
  if (
    value.length === 0
    || value.length > 16384
    || /[^\x20-\x7e]/.test(value)
    || !/(?:^|;\s*)[^=;\s]+=/.test(value)
  ) {
    throw new QwenInputError('INVALID_COOKIE', 'cookie')
  }
  return value
}

/** Validate the polling interval in seconds. */
export function normalizeRefreshInterval(value) {
  if (
    typeof value !== 'number'
    || !Number.isInteger(value)
    || value < MIN_REFRESH_INTERVAL_SECONDS
    || value > MAX_REFRESH_INTERVAL_SECONDS
  ) {
    throw new QwenInputError('INVALID_INTERVAL', 'refreshIntervalSeconds')
  }
  return value
}

/** Extract the CSRF-style request token from the server-rendered console document. */
export function extractSecToken(html) {
  if (typeof html !== 'string') return null
  const match = /\bSEC_TOKEN['"]?\s*[:=]\s*(['"])([A-Za-z0-9_-]{8,256})\1/.exec(html)
  return match?.[2] ?? null
}

/** Build the exact application/x-www-form-urlencoded body observed from the console's usage request. */
export function buildUsageForm(secToken) {
  if (typeof secToken !== 'string' || !/^[A-Za-z0-9_-]{8,256}$/.test(secToken)) {
    throw new QwenUsageError('AUTH_EXPIRED')
  }
  const params = {
    Api: API_NAME,
    Data: {
      cornerstoneParam: {
        domain: 'platform.qianwenai.com',
        consoleSite: 'QIANWENAI',
        console: 'ONE_CONSOLE',
        xsp_lang: 'zh-CN',
        protocol: 'V2',
        productCode: 'p_efm',
      },
    },
    V: '1.0',
  }
  return new URLSearchParams({
    product: 'sfm_bailian',
    action: 'BroadScopeAspnGateway',
    sec_token: secToken,
    region: REGION,
    params: JSON.stringify(params),
  }).toString()
}

function finiteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** Convert the nested usage envelope to the only fields the UI needs. */
export function parseUsagePayload(payload, fetchedAt = Date.now()) {
  if (payload === null || typeof payload !== 'object') throw new QwenUsageError('SCHEMA_ERROR')
  const gateway = payload.data
  const envelope = gateway?.DataV2?.data
  const metric = envelope?.data
  if (
    payload.successResponse !== true
    || gateway?.success !== true
    || envelope?.success !== true
    || envelope?.code !== 'SUCCESS'
    || metric === null
    || typeof metric !== 'object'
  ) {
    const signal = [gateway?.errorCode, envelope?.code, payload.code].filter(Boolean).join(' ')
    throw new QwenUsageError(AUTH_PATTERN.test(signal) ? 'AUTH_EXPIRED' : 'UPSTREAM_REJECTED')
  }
  const used = finiteNumber(metric.per1MonthUsedCredits)
  const total = finiteNumber(metric.per1MonthTotalCredits)
  const resetAtMs = finiteNumber(metric.per1MonthResetTime)
  if (used === null || total === null || resetAtMs === null || used < 0 || total <= 0 || resetAtMs <= 0) {
    throw new QwenUsageError('SCHEMA_ERROR')
  }
  const remaining = Math.max(0, total - used)
  const remainingFraction = Math.min(1, Math.max(0, remaining / total))
  return {
    remaining,
    used,
    total,
    remainingFraction,
    remainingPercent: remainingFraction * 100,
    resetAtMs,
    fetchedAt,
  }
}

function statusFailure(status) {
  if (status === 401 || status === 403 || (status >= 300 && status < 400)) return new QwenUsageError('AUTH_EXPIRED')
  if (status >= 500) return new QwenUsageError('UPSTREAM_UNAVAILABLE')
  return new QwenUsageError('UPSTREAM_REJECTED')
}

function assertSuccessStatus(status) {
  if (status < 200 || status >= 300) throw statusFailure(status)
}

function consoleHeaders(cookie, extra = {}) {
  return {
    'Accept-Language': 'zh-CN,zh;q=0.9',
    Cookie: cookie,
    'User-Agent': USER_AGENT,
    ...extra,
  }
}

async function timedFetch(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, timeoutMs)
  timer.unref?.()
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal })
  } catch (error) {
    throw new QwenUsageError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK', { cause: error })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Fetch the live personal Token Plan allowance.
 * A console HTML request supplies a session-bound SEC_TOKEN; only allow-listed Qianwen origins receive the Cookie.
 */
export async function fetchUsage(options = {}) {
  const {
    cookie,
    fetchImpl = globalThis.fetch,
    now = Date.now,
    timeoutMs = 15000,
  } = options
  if (typeof fetchImpl !== 'function') throw new QwenUsageError('NETWORK')
  const headers = consoleHeaders(cookie, { Accept: 'text/html,application/xhtml+xml' })

  const page = await timedFetch(fetchImpl, TARGET_URL, { method: 'GET', redirect: 'manual', headers }, timeoutMs)
  assertSuccessStatus(page.status)
  const html = await page.text()
  const secToken = extractSecToken(html)
  if (secToken === null) throw new QwenUsageError('AUTH_EXPIRED')

  const post = await timedFetch(fetchImpl, USAGE_ENDPOINT, {
    method: 'POST',
    redirect: 'manual',
    headers: consoleHeaders(cookie, {
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/x-www-form-urlencoded',
      Origin: CONSOLE_ORIGIN,
      Referer: TARGET_URL,
    }),
    body: buildUsageForm(secToken),
  }, timeoutMs)
  assertSuccessStatus(post.status)
  const text = await post.text()
  if (text.length > 1_000_000) throw new QwenUsageError('SCHEMA_ERROR')
  let payload
  try {
    payload = JSON.parse(text)
  } catch (error) {
    throw new QwenUsageError('SCHEMA_ERROR', { cause: error })
  }
  return parseUsagePayload(payload, now())
}
