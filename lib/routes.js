/** Authenticated, same-origin Host routes used by the Client plugin. */
import { PUBLIC_ROUTE_PREFIX } from './controller.js'
import { QwenInputError } from './qwen-api.js'

const MAX_BODY_BYTES = 32 * 1024

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

function sendError(res, status, code, field) {
  sendJson(res, status, {
    ok: false,
    error: field === undefined ? { code } : { code, field },
  })
}

function sameOrigin(req) {
  const origin = req.headers?.origin
  if (typeof origin !== 'string' || origin === '') return true
  try {
    return new URL(origin).host.toLowerCase() === String(req.headers?.host ?? '').toLowerCase()
  } catch {
    return false
  }
}

function invalidBody() {
  return new QwenInputError('INVALID_BODY', 'body')
}

function routePath(url) {
  const pathname = new URL(url ?? '/', 'http://localhost').pathname
  return pathname.startsWith(PUBLIC_ROUTE_PREFIX)
    ? pathname.slice(PUBLIC_ROUTE_PREFIX.length) || '/'
    : pathname
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', chunk => {
      if (tooLarge) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(new QwenInputError('BODY_TOO_LARGE', 'body'))
        return
      }
      if (size === 0) {
        resolve({})
        return
      }
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
          reject(invalidBody())
          return
        }
        resolve(value)
      } catch {
        reject(invalidBody())
      }
    })
    req.on('error', () => { reject(invalidBody()) })
  })
}

/** Create the Node request handler mounted at PUBLIC_ROUTE_PREFIX with DSH's required authentication. */
export function createQwenUsageHandler(controller) {
  return async function qwenUsageHandler(req, res) {
    try {
      if (!sameOrigin(req)) {
        sendError(res, 403, 'FORBIDDEN')
        return
      }
      const path = routePath(req.url)
      if (req.method === 'GET' && path === '/state') {
        sendJson(res, 200, { ok: true, state: controller.snapshot() })
        return
      }
      if (req.method === 'POST' && (path === '/refresh' || path === '/settings')) {
        if (req.headers?.['x-dsh-qwen-usage'] !== '1') {
          sendError(res, 403, 'FORBIDDEN')
          return
        }
        if (path === '/refresh') {
          const state = await controller.requestRefresh()
          sendJson(res, 200, { ok: true, state })
          return
        }
        const body = await readJson(req)
        const state = await controller.updateSettings(body)
        sendJson(res, 200, { ok: true, state })
        return
      }
      if (path === '/state' || path === '/refresh' || path === '/settings') {
        sendError(res, 405, 'METHOD_NOT_ALLOWED')
        return
      }
      sendError(res, 404, 'NOT_FOUND')
    } catch (error) {
      if (error instanceof QwenInputError) {
        const status = error.code === 'BODY_TOO_LARGE' ? 413 : 400
        sendError(res, status, error.code, error.field)
        return
      }
      sendError(res, 500, 'HOST_ERROR')
    }
  }
}
