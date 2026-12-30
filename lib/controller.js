/** Credential-backed polling state machine for the Qianwen usage bar. */
import {
  DEFAULT_REFRESH_INTERVAL_SECONDS,
  QwenInputError,
  QwenUsageError,
  fetchUsage,
  normalizeCookieInput,
  normalizeRefreshInterval,
} from './qwen-api.js'

export const SETTINGS_RECORD_KEY = 'qwen-usage/settings'
export const PUBLIC_ROUTE_PREFIX = '/_dsh/qwen-usage'

const AUTH_EXPIRED = 'AUTH_EXPIRED'
const NON_RETRYABLE_CODES = new Set([AUTH_EXPIRED, 'NOT_CONFIGURED', 'INVALID_COOKIE'])
const DEFAULT_TIMERS = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: handle => globalThis.clearTimeout(handle),
}

function publicError(code) {
  return { code, retryable: !NON_RETRYABLE_CODES.has(code) }
}

function payloadOf(record) {
  if (record?.kind !== 'grant' || record.payload === null || typeof record.payload !== 'object') return {}
  return record.payload
}

function storedCookie(value) {
  if (typeof value !== 'string') return undefined
  try {
    return normalizeCookieInput(value)
  } catch {
    return undefined
  }
}

function storedInterval(value) {
  try {
    return normalizeRefreshInterval(value)
  } catch {
    return DEFAULT_REFRESH_INTERVAL_SECONDS
  }
}

export class QwenUsageController {
  constructor(options) {
    this.credentials = options.credentials
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
    this.now = options.now ?? Date.now
    this.timeoutMs = options.timeoutMs ?? 15000
    this.timers = options.timers ?? DEFAULT_TIMERS
    this.revision = 0
    this.cookie = undefined
    this.interval = DEFAULT_REFRESH_INTERVAL_SECONDS
    this.state = {
      revision: 0,
      ready: false,
      configured: false,
      refreshing: false,
      data: null,
      error: null,
      lastAttemptAt: null,
      settings: { refreshIntervalSeconds: this.interval },
    }
    this._disposed = false
    this._started = false
    this._inFlight = null
    this._timer = null
    this._authPaused = false
  }

  /** Public, credential-free snapshot suitable for JSON serialization. */
  snapshot() {
    return JSON.parse(JSON.stringify(this.state))
  }

  _publish(patch) {
    this.revision += 1
    this.state = { ...this.state, ...patch, revision: this.revision }
  }

  async start() {
    if (this._started) return
    this._started = true
    try {
      const record = await this.credentials.readRecord(SETTINGS_RECORD_KEY)
      if (this._disposed) return
      const payload = payloadOf(record)
      this.cookie = storedCookie(payload.cookie)
      this.interval = storedInterval(payload.refreshIntervalSeconds)
      this._publish({
        ready: true,
        configured: this.cookie !== undefined,
        settings: { refreshIntervalSeconds: this.interval },
        error: this.cookie === undefined ? publicError('NOT_CONFIGURED') : null,
      })
      if (this.cookie !== undefined) await this.requestRefresh()
    } catch {
      if (this._disposed) return
      this._publish({ ready: true, configured: false, error: publicError('STORAGE_ERROR') })
    }
  }

  /** Start one refresh, or join the refresh already in flight. */
  refresh() {
    if (this._disposed) return Promise.resolve(this.snapshot())
    if (this._inFlight !== null) return this._inFlight
    if (this.cookie === undefined) {
      this._publish({ ready: true, configured: false, refreshing: false, error: publicError('NOT_CONFIGURED') })
      return Promise.resolve(this.snapshot())
    }
    const cookie = this.cookie
    this._publish({ ready: true, configured: true, refreshing: true, error: null })
    const operation = this._fetchSnapshot(cookie)
    this._inFlight = operation
    const clear = () => {
      if (this._inFlight === operation) this._inFlight = null
    }
    void operation.then(clear, clear)
    return operation
  }

  /** Run one upstream cycle for the captured cookie, ignoring stale completions. */
  async _fetchSnapshot(cookie) {
    try {
      const data = await fetchUsage({
        cookie,
        fetchImpl: this.fetchImpl,
        now: this.now,
        timeoutMs: this.timeoutMs,
      })
      if (this._disposed || this.cookie !== cookie) return this.snapshot()
      this._authPaused = false
      this._publish({
        ready: true,
        configured: true,
        refreshing: false,
        data,
        error: null,
        lastAttemptAt: this.now(),
      })
    } catch (error) {
      if (this._disposed || this.cookie !== cookie) return this.snapshot()
      const code = error instanceof QwenUsageError ? error.code : 'INTERNAL_ERROR'
      this._authPaused = code === AUTH_EXPIRED
      this._publish({
        ready: true,
        configured: true,
        refreshing: false,
        error: publicError(code),
        lastAttemptAt: this.now(),
      })
    }
    return this.snapshot()
  }

  /** Refresh on behalf of a button click or the polling timer and re-arm the next poll. */
  async requestRefresh() {
    const snapshot = await this.refresh()
    this._armTimer()
    return snapshot
  }

  _clearTimer() {
    if (this._timer !== null) {
      this.timers.clearTimeout(this._timer)
      this._timer = null
    }
  }

  _armTimer() {
    this._clearTimer()
    if (this._disposed || this._authPaused || this.cookie === undefined || !this.state.ready) return
    const tick = async () => {
      this._timer = null
      await this.refresh()
      if (!this._disposed && !this._authPaused) this._armTimer()
    }
    const handle = this.timers.setTimeout(() => { void tick() }, this.interval * 1000)
    handle?.unref?.()
    this._timer = handle
  }

  /**
   * Persist settings in one plugin-owned DSH credential record, then verify them immediately.
   * Throws QwenInputError before any write when an input is malformed.
   */
  async updateSettings(patch) {
    if (patch === null || typeof patch !== 'object') throw new QwenInputError('INVALID_INPUT', 'settings')
    const hasCookie = Object.prototype.hasOwnProperty.call(patch, 'cookie')
    const hasInterval = Object.prototype.hasOwnProperty.call(patch, 'refreshIntervalSeconds')
    if (!hasCookie && !hasInterval) throw new QwenInputError('INVALID_INPUT', 'settings')
    const cookieInput = hasCookie ? normalizeCookieInput(patch.cookie) : undefined
    const intervalInput = hasInterval ? normalizeRefreshInterval(patch.refreshIntervalSeconds) : undefined
    if (this._disposed) return this.snapshot()

    let nextCookie = this.cookie
    let nextInterval = this.interval
    await this.credentials.modifyRecord(SETTINGS_RECORD_KEY, async current => {
      const previous = payloadOf(current)
      nextInterval = hasInterval ? intervalInput : storedInterval(previous.refreshIntervalSeconds)
      nextCookie = hasCookie ? cookieInput : storedCookie(previous.cookie) ?? this.cookie
      const payload = { version: 1, refreshIntervalSeconds: nextInterval, updatedAt: this.now() }
      if (nextCookie !== undefined) payload.cookie = nextCookie
      return { kind: 'grant', payload }
    })
    if (this._disposed) return this.snapshot()

    // Let an old request finish before clearing its data, so it cannot repaint a previous account's value.
    if (this._inFlight !== null) await this._inFlight.catch(() => undefined)
    if (this._disposed) return this.snapshot()
    this.interval = nextInterval
    this.cookie = nextCookie
    if (hasCookie) {
      this._authPaused = false
      this._publish({
        ready: true,
        configured: true,
        refreshing: false,
        data: null,
        error: null,
        settings: { refreshIntervalSeconds: nextInterval },
      })
    } else {
      this._publish({ settings: { refreshIntervalSeconds: nextInterval } })
    }
    if (this.cookie === undefined || (this._authPaused && !hasCookie)) {
      this._armTimer()
      return this.snapshot()
    }
    return this.requestRefresh()
  }

  dispose() {
    this._disposed = true
    this._clearTimer()
  }
}
