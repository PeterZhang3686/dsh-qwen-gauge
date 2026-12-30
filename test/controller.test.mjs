import assert from 'node:assert/strict'
import test from 'node:test'
import { QwenUsageController, SETTINGS_RECORD_KEY } from '../lib/controller.js'
import { QwenInputError, TARGET_URL, USAGE_ENDPOINT } from '../lib/qwen-api.js'

function fakeTimers() {
  let id = 0
  const pending = new Map()
  return {
    pending,
    setTimeout(fn, ms) { const handle = ++id; pending.set(handle, { fn, ms }); return handle },
    clearTimeout(handle) { pending.delete(handle) },
    latest() { return [...pending.values()].at(-1) },
  }
}

function memoryCredentials(initial) {
  const records = new Map()
  if (initial !== undefined) records.set(SETTINGS_RECORD_KEY, structuredClone(initial))
  return {
    records,
    async readRecord(key) { return structuredClone(records.get(key)) },
    async modifyRecord(key, mutate) {
      const next = await mutate(structuredClone(records.get(key)))
      if (next !== undefined) records.set(key, structuredClone(next))
      return structuredClone(records.get(key))
    },
  }
}

const storedRecord = (payload = {}) => ({ kind: 'grant', payload: { version: 1, refreshIntervalSeconds: 300, cookie: 'sid=stored; theme=dark', ...payload } })

function gatewayResponse(used = 250, total = 20000) {
  return {
    code: '200', successResponse: true,
    data: { success: true, DataV2: { data: { success: true, code: 'SUCCESS', data: {
      per1MonthUsedCredits: used, per1MonthTotalCredits: total, per1MonthResetTime: 1800892800000,
    } } } },
  }
}

function scriptedFetch(handler) {
  let state = 'ok'
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url, init })
    if (state === 'network') throw new TypeError('fetch failed')
    if (state === 'auth') return new Response('<html>login required</html>', { status: 200 })
    return handler(url, init)
  }
  return { calls, fetchImpl, setState(value) { state = value } }
}

const okHandler = used => async url => {
  if (url === TARGET_URL) return new Response('<script>SEC_TOKEN: "TestToken_1234567890"</script>', { status: 200 })
  if (url === USAGE_ENDPOINT) return new Response(JSON.stringify(gatewayResponse(used)), { status: 200 })
  throw new Error('unexpected URL')
}

test('fresh install reports unconfigured without polling or leaking records', async () => {
  const timers = fakeTimers()
  const credentials = memoryCredentials()
  const fetch = scriptedFetch(okHandler(250))
  const controller = new QwenUsageController({ credentials, fetchImpl: fetch.fetchImpl, timers })
  await controller.start()
  const state = controller.snapshot()
  assert.equal(state.ready, true)
  assert.equal(state.configured, false)
  assert.equal(state.error.code, 'NOT_CONFIGURED')
  assert.equal(fetch.calls.length, 0)
  assert.equal(timers.pending.size, 0)
  controller.dispose()
})

test('stored credentials load privately, refresh immediately, and schedule the configured interval', async () => {
  let clock = 1000
  const timers = fakeTimers()
  const credentials = memoryCredentials(storedRecord({ refreshIntervalSeconds: 600 }))
  const fetch = scriptedFetch(okHandler(250))
  const controller = new QwenUsageController({ credentials, fetchImpl: fetch.fetchImpl, timers, now: () => ++clock })
  await controller.start()
  const state = controller.snapshot()
  assert.equal(state.configured, true)
  assert.equal(state.refreshing, false)
  assert.equal(state.error, null)
  assert.equal(state.data.total, 20000)
  assert.equal(state.data.remaining, 19750)
  assert.equal(state.data.remainingFraction, 0.9875)
  assert.equal(state.settings.refreshIntervalSeconds, 600)
  assert.equal(fetch.calls.length, 2)
  assert.equal(timers.latest().ms, 600000)
  assert.equal(JSON.stringify(state).includes('sid=stored'), false)
  assert.equal(JSON.stringify(state).includes('SEC_TOKEN'), false)
  controller.dispose()
  assert.equal(timers.pending.size, 0)
})

test('network failures keep the last good snapshot but expose a retryable error and keep polling', async () => {
  const timers = fakeTimers()
  const fetch = scriptedFetch(okHandler(250))
  const controller = new QwenUsageController({ credentials: memoryCredentials(storedRecord()), fetchImpl: fetch.fetchImpl, timers })
  await controller.start()
  const good = controller.snapshot().data
  fetch.setState('network')
  const state = await controller.requestRefresh()
  assert.equal(state.error.code, 'NETWORK')
  assert.equal(state.error.retryable, true)
  assert.deepEqual(state.data, good)
  assert.equal(timers.pending.size, 1)
  assert.equal(timers.latest().ms, 300000)
  controller.dispose()
})

test('authentication failure pauses automatic polling until updated credentials succeed', async () => {
  const timers = fakeTimers()
  const fetch = scriptedFetch(okHandler(250))
  const credentials = memoryCredentials(storedRecord())
  const controller = new QwenUsageController({ credentials, fetchImpl: fetch.fetchImpl, timers })
  await controller.start()
  fetch.setState('auth')
  const failed = await controller.requestRefresh()
  assert.equal(failed.error.code, 'AUTH_EXPIRED')
  assert.equal(timers.pending.size, 0)

  fetch.setState('ok')
  const recovered = await controller.updateSettings({ cookie: 'Cookie: sid=fresh; theme=light' })
  assert.equal(recovered.error, null)
  assert.equal(recovered.configured, true)
  assert.equal(recovered.data.remaining, 19750)
  assert.equal(timers.pending.size, 1)
  const record = credentials.records.get(SETTINGS_RECORD_KEY)
  assert.equal(record.kind, 'grant')
  assert.equal(record.payload.cookie, 'sid=fresh; theme=light')
  assert.equal(record.payload.refreshIntervalSeconds, 300)
  controller.dispose()
})

test('concurrent refresh requests share one upstream cycle', async () => {
  let release
  let holdNow = false
  const held = new Promise(resolve => { release = resolve })
  const fetch = scriptedFetch(async (url, init) => {
    if (url === TARGET_URL) {
      if (holdNow) await held
      return new Response('<script>SEC_TOKEN: "TestToken_1234567890"</script>', { status: 200 })
    }
    return new Response(JSON.stringify(gatewayResponse()), { status: 200 })
  })
  const controller = new QwenUsageController({ credentials: memoryCredentials(storedRecord()), fetchImpl: fetch.fetchImpl, timers: fakeTimers() })
  await controller.start()
  const before = fetch.calls.length
  holdNow = true
  const first = controller.refresh()
  const second = controller.refresh()
  assert.strictEqual(first, second)
  assert.equal(fetch.calls.length, before + 1)
  release()
  await Promise.all([first, second])
  assert.equal(fetch.calls.length, before + 2)
  assert.equal(controller.snapshot().refreshing, false)
  controller.dispose()
})

test('settings validation happens before persistence and interval-only changes re-arm polling', async () => {
  const timers = fakeTimers()
  const fetch = scriptedFetch(okHandler(250))
  const credentials = memoryCredentials(storedRecord())
  const controller = new QwenUsageController({ credentials, fetchImpl: fetch.fetchImpl, timers })
  await controller.start()
  assert.equal(timers.latest().ms, 300000)
  await assert.rejects(controller.updateSettings({ refreshIntervalSeconds: 29 }), error => error instanceof QwenInputError && error.code === 'INVALID_INTERVAL')
  await assert.rejects(controller.updateSettings({ cookie: 'bad\nheader' }), error => error instanceof QwenInputError && error.code === 'INVALID_COOKIE')
  assert.equal(credentials.records.get(SETTINGS_RECORD_KEY).payload.refreshIntervalSeconds, 300)
  assert.equal(credentials.records.get(SETTINGS_RECORD_KEY).payload.cookie, 'sid=stored; theme=dark')

  const state = await controller.updateSettings({ refreshIntervalSeconds: 60 })
  assert.equal(state.settings.refreshIntervalSeconds, 60)
  assert.equal(state.data.remaining, 19750)
  assert.equal(timers.latest().ms, 60000)
  assert.equal(credentials.records.get(SETTINGS_RECORD_KEY).payload.cookie, 'sid=stored; theme=dark')
  controller.dispose()
})

test('an invalid stored cookie is discarded and never reused when only the interval changes', async () => {
  const timers = fakeTimers()
  const fetch = scriptedFetch(okHandler(250))
  const credentials = memoryCredentials(storedRecord({ cookie: 'bad\nheader' }))
  const controller = new QwenUsageController({ credentials, fetchImpl: fetch.fetchImpl, timers })
  await controller.start()
  assert.equal(controller.snapshot().configured, false)
  assert.equal(controller.snapshot().error.code, 'NOT_CONFIGURED')
  assert.equal(fetch.calls.length, 0)

  const state = await controller.updateSettings({ refreshIntervalSeconds: 60 })
  assert.equal(state.configured, false)
  assert.equal(state.settings.refreshIntervalSeconds, 60)
  assert.equal(state.error.code, 'NOT_CONFIGURED')
  assert.equal(fetch.calls.length, 0)
  assert.equal(timers.pending.size, 0)
  const record = credentials.records.get(SETTINGS_RECORD_KEY)
  assert.equal(record.payload.cookie, undefined)
  assert.equal(record.payload.refreshIntervalSeconds, 60)
  controller.dispose()
})
