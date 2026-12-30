window.__ModuleLoader__.load({
  id: '@local/dsh-qwen-usage',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } = React

    const NS = 'qwenUsage'
    const API_BASE = '/_dsh/qwen-usage'
    const TARGET_URL = 'https://platform.qianwenai.com/home/analytics/token-plan/individual?region=cn-beijing'
    const MIN_INTERVAL = 30
    const MAX_INTERVAL = 3600
    const DEFAULT_INTERVAL = 300
    const PANEL_GAP = 10
    const POLL_INTERVAL_MS = 3000
    const HOVER_CLOSE_DELAY_MS = 220
    const DIALOG_FOCUS_DELAY_MS = 20
    const MAX_ANCESTOR_DEPTH = 8
    const TOOLTIP_MARGIN = 12
    const TOOLTIP_SIDE_GAP = 8
    const TOOLTIP_HORIZONTAL_GAP = 10
    const CARD_INSET = 6
    const CREDIT_FORMATTER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
    const ERROR_CODES = new Set([
      'NOT_CONFIGURED', 'AUTH_EXPIRED', 'TIMEOUT', 'NETWORK', 'UPSTREAM_UNAVAILABLE',
      'UPSTREAM_REJECTED', 'SCHEMA_ERROR', 'STORAGE_ERROR', 'INTERNAL_ERROR',
      'HOST_UNREACHABLE', 'INVALID_COOKIE', 'INVALID_INTERVAL', 'HOST_ERROR',
    ])
    const COOKIE_PAIR_PATTERN = /(?:^|;\s*)[^=;\s]+=/

    const zh = {
      'ariaTitle': '千问 Token Plan 剩余额度',
      'clickRefresh': '点击刷新',
      'refreshing': '正在刷新…',
      'actions': '额度操作',
      'openInBrowser': '在系统默认浏览器中打开千问',
      'openSettings': '打开千问额度设置',
      'pinToggle': '固定额度详情',
      'remaining': '剩余',
      'remainingAmount': '剩余量 / 总量',
      'resetTime': '重置时间',
      'updatedAt': '数据更新',
      'details': '千问额度详情',
      'staleNote': '上次成功数据',
      'connecting': '正在读取千问额度…',
      'refreshingGuide': '正在从千问控制台刷新数据。',
      'error.NOT_CONFIGURED.title': '尚未配置千问登录态',
      'error.NOT_CONFIGURED.guide': '在设置中粘贴浏览器请求里的 Cookie，即可开始监控。',
      'error.AUTH_EXPIRED.title': '千问登录态已失效',
      'error.AUTH_EXPIRED.guide': '请重新获取 Cookie 并在设置中更新。',
      'error.TIMEOUT.title': '连接千问超时',
      'error.TIMEOUT.guide': '请检查网络后重试；稍后会自动再试。',
      'error.NETWORK.title': '无法连接千问',
      'error.NETWORK.guide': '请检查网络或代理设置；稍后会自动重试。',
      'error.UPSTREAM_UNAVAILABLE.title': '千问服务暂时不可用',
      'error.UPSTREAM_UNAVAILABLE.guide': '千问返回了服务端错误，稍后会自动重试。',
      'error.UPSTREAM_REJECTED.title': '千问拒绝了额度请求',
      'error.UPSTREAM_REJECTED.guide': '登录态可能已变化或接口已调整，请重试或更新 Cookie。',
      'error.SCHEMA_ERROR.title': '额度数据格式异常',
      'error.SCHEMA_ERROR.guide': '千问返回了无法识别的数据，插件可能需要更新。',
      'error.STORAGE_ERROR.title': '无法读取本机凭证',
      'error.STORAGE_ERROR.guide': '请检查 DSH 凭证存储后重试。',
      'error.INTERNAL_ERROR.title': '额度刷新失败',
      'error.INTERNAL_ERROR.guide': '发生本地错误，请稍后重试。',
      'error.HOST_UNREACHABLE.title': '无法连接 DSH 后端',
      'error.HOST_UNREACHABLE.guide': '请确认插件已启用，或稍后重试。',
      'error.INVALID_COOKIE.title': 'Cookie 格式无效',
      'error.INVALID_COOKIE.guide': '请粘贴浏览器请求标头里的完整 Cookie 值。',
      'error.INVALID_INTERVAL.title': '刷新间隔无效',
      'error.INVALID_INTERVAL.guide': '请输入 30 到 3600 之间的整数秒数。',
      'error.HOST_ERROR.title': '保存设置失败',
      'error.HOST_ERROR.guide': 'DSH 后端未能保存设置，请稍后重试。',
      'settingsTitle': '设置',
      'cookieLabel': '登录凭证（Cookie）',
      'cookieSavedBadge': '已保存',
      'cookieMissingBadge': '未配置',
      'cookieSavedPlaceholder': '凭证只保存在本机 DSH 凭证存储中，不会写入源码、日志或浏览器存储。',
      'cookiePlaceholder': '粘贴请求标头 Cookie 的完整值',
      'cookieHint': '获取方式：登录千问控制台 → F12 → 网络 → 刷新用量 → 选择 usage 请求 → 复制请求标头 Cookie 的值。不要只复制 document.cookie。',
      'show': '显示',
      'hide': '隐藏',
      'intervalLabel': '自动刷新间隔（秒）',
      'intervalHint': '30–3600 秒，默认 300 秒（5 分钟）。',
      'save': '保存并验证',
      'saving': '正在保存并验证…',
      'cancel': '取消',
      'close': '关闭',
      'cookieRequired': '请先粘贴 Cookie。',
      'invalidCookie': '请输入包含 name=value 的有效 Cookie，且不能包含换行。',
      'invalidInterval': '请输入 30 到 3600 之间的整数。',
      'savedNotVerified': '凭证已保存，但暂时无法验证：',
      'settingsSavedNotVerified': '设置已保存，但暂时无法验证：',
      'saveFailed': '无法保存设置，请稍后重试。',
    }

    const en = {
      'ariaTitle': 'Qianwen Token Plan remaining allowance',
      'clickRefresh': 'Click to refresh',
      'refreshing': 'Refreshing…',
      'actions': 'Allowance actions',
      'openInBrowser': 'Open Qianwen in the system default browser',
      'openSettings': 'Open Qianwen allowance settings',
      'pinToggle': 'Pin allowance details',
      'remaining': 'Remaining',
      'remainingAmount': 'Remaining / total',
      'resetTime': 'Resets',
      'updatedAt': 'Data updated',
      'details': 'Qianwen allowance details',
      'staleNote': 'Last successful reading',
      'connecting': 'Reading Qianwen allowance…',
      'refreshingGuide': 'Refreshing data from the Qianwen console.',
      'error.NOT_CONFIGURED.title': 'Qianwen sign-in not configured',
      'error.NOT_CONFIGURED.guide': 'Add the Cookie from a browser request in settings to start monitoring.',
      'error.AUTH_EXPIRED.title': 'Qianwen session expired',
      'error.AUTH_EXPIRED.guide': 'Get a fresh Cookie and update it in settings.',
      'error.TIMEOUT.title': 'Qianwen request timed out',
      'error.TIMEOUT.guide': 'Check your network and try again; another attempt will follow.',
      'error.NETWORK.title': 'Cannot reach Qianwen',
      'error.NETWORK.guide': 'Check your network or proxy; this will retry automatically.',
      'error.UPSTREAM_UNAVAILABLE.title': 'Qianwen is temporarily unavailable',
      'error.UPSTREAM_UNAVAILABLE.guide': 'Qianwen returned a server error; this will retry automatically.',
      'error.UPSTREAM_REJECTED.title': 'Qianwen rejected the usage request',
      'error.UPSTREAM_REJECTED.guide': 'The session or endpoint may have changed; retry or update the Cookie.',
      'error.SCHEMA_ERROR.title': 'Unexpected allowance data',
      'error.SCHEMA_ERROR.guide': 'Qianwen returned unrecognized data; the plugin may need an update.',
      'error.STORAGE_ERROR.title': 'Cannot read local credentials',
      'error.STORAGE_ERROR.guide': 'Check DSH credential storage and try again.',
      'error.INTERNAL_ERROR.title': 'Allowance refresh failed',
      'error.INTERNAL_ERROR.guide': 'A local error occurred; please try again.',
      'error.HOST_UNREACHABLE.title': 'Cannot reach the DSH backend',
      'error.HOST_UNREACHABLE.guide': 'Make sure the plugin is enabled, then try again.',
      'error.INVALID_COOKIE.title': 'Invalid Cookie format',
      'error.INVALID_COOKIE.guide': 'Paste the complete Cookie value from the browser request headers.',
      'error.INVALID_INTERVAL.title': 'Invalid refresh interval',
      'error.INVALID_INTERVAL.guide': 'Enter a whole number of seconds from 30 to 3600.',
      'error.HOST_ERROR.title': 'Could not save settings',
      'error.HOST_ERROR.guide': 'The DSH backend could not save the settings. Try again.',
      'settingsTitle': 'Settings',
      'cookieLabel': 'Sign-in credential (Cookie)',
      'cookieSavedBadge': 'Saved',
      'cookieMissingBadge': 'Not configured',
      'cookieSavedPlaceholder': 'The credential stays in the local DSH credential store. It is never written to source, logs, or browser storage.',
      'cookiePlaceholder': 'Paste the full Cookie request-header value',
      'cookieHint': 'How to get it: sign in to the Qianwen console → F12 → Network → refresh usage → select the usage request → copy the Cookie request header. Do not copy only document.cookie.',
      'show': 'Show',
      'hide': 'Hide',
      'intervalLabel': 'Auto-refresh interval (seconds)',
      'intervalHint': '30–3600 seconds; default 300 (5 minutes).',
      'save': 'Save and verify',
      'saving': 'Saving and verifying…',
      'cancel': 'Cancel',
      'close': 'Close',
      'cookieRequired': 'Paste a Cookie first.',
      'invalidCookie': 'Enter a valid Cookie containing name=value and no line breaks.',
      'invalidInterval': 'Enter a whole number from 30 to 3600.',
      'savedNotVerified': 'The credential was saved, but verification did not pass yet:',
      'settingsSavedNotVerified': 'Settings were saved, but verification did not pass yet:',
      'saveFailed': 'Could not save settings. Try again.',
    }

    function describeError(t, code) {
      const key = ERROR_CODES.has(code) ? code : 'INTERNAL_ERROR'
      return { title: t(`error.${key}.title`), guide: t(`error.${key}.guide`) }
    }

    function clampFraction(value) {
      return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
    }

    function formatPercentValue(fraction) {
      return (clampFraction(fraction) * 100).toFixed(1)
    }

    function formatPercent(fraction) {
      return `${formatPercentValue(fraction)}%`
    }

    function formatCredits(value) {
      return CREDIT_FORMATTER.format(value)
    }

    /** The exact allowance label shown by the percentage tooltip; null means there is no usable reading. */
    function formatAmountText(data) {
      if (data === null || typeof data !== 'object'
        || !Number.isFinite(data.remaining) || !Number.isFinite(data.total)) return null
      return `${formatCredits(data.remaining)} / ${formatCredits(data.total)}`
    }

    /**
     * Mirrors DSH's native Tooltip placement: prefer the requested side, then its
     * opposite, then the perpendicular sides, keeping a 12px viewport margin.
     */
    function placeQuotaTooltip({
      anchor, width, height, viewportWidth, viewportHeight, side = 'right', gap = TOOLTIP_SIDE_GAP,
    }) {
      const margin = TOOLTIP_MARGIN
      const opposite = { right: 'left', left: 'right', bottom: 'top', top: 'bottom' }
      const maxWidth = Math.max(0, viewportWidth - margin * 2)
      const maxHeight = Math.max(0, viewportHeight - margin * 2)
      const clampedWidth = Math.min(width, maxWidth)
      const clampedHeight = Math.min(height, maxHeight)
      const clampX = x => Math.max(margin, Math.min(x, viewportWidth - margin - clampedWidth))
      const clampY = y => Math.max(margin, Math.min(y, viewportHeight - margin - clampedHeight))
      const horizontal = side === 'right' || side === 'left'
      const candidates = [side, opposite[side], ...(horizontal ? ['bottom', 'top'] : ['right', 'left'])]
      const centeredTop = clampY((anchor.top + anchor.bottom - clampedHeight) / 2)
      const centeredLeft = clampX((anchor.left + anchor.right - clampedWidth) / 2)
      const positions = {
        right: { left: anchor.right + TOOLTIP_HORIZONTAL_GAP, top: centeredTop },
        left: { left: anchor.left - TOOLTIP_HORIZONTAL_GAP - clampedWidth, top: centeredTop },
        bottom: { left: centeredLeft, top: anchor.bottom + gap },
        top: { left: centeredLeft, top: anchor.top - gap - clampedHeight },
      }
      for (const candidate of candidates) {
        const position = positions[candidate]
        if (position.left >= margin && position.top >= margin
          && position.left + clampedWidth <= viewportWidth - margin
          && position.top + clampedHeight <= viewportHeight - margin) {
          return { ...position, side: candidate, width: clampedWidth, height: clampedHeight, overflow: false }
        }
      }
      const fallback = positions[side]
      return {
        left: clampX(fallback.left), top: clampY(fallback.top), side,
        width: clampedWidth, height: clampedHeight, overflow: true,
      }
    }

    /**
     * Slide a right-side amount bubble left just enough to stay inside the details
     * card. When the card is too narrow to keep a small gap from the trigger,
     * retain the viewport-clamped placement instead of covering the percentage.
     */
    function containQuotaTooltip(placement, anchor, panel, inset = CARD_INSET, minGap = 4) {
      if (placement === null || panel === null || placement.side !== 'right') return placement
      const right = panel.right - inset
      if (placement.left + placement.width <= right) return placement
      const left = Math.max(panel.left + inset, right - placement.width)
      if (left + placement.width > right || left < anchor.right + minGap) return placement
      return { ...placement, left, overflow: false }
    }

    function rectanglesOverlap(a, b, padding = 0) {
      return a.left < b.right + padding && a.right > b.left - padding
        && a.top < b.bottom + padding && a.bottom > b.top - padding
    }

    /**
     * Prefer the right side of the percentage, but drop the amount bubble below
     * the header when it would cover the top-right tool buttons.
     */
    function placeQuotaAmountTooltip({
      anchor, width, height, viewportWidth, viewportHeight, panel = null, tools = null,
    }) {
      const preferred = containQuotaTooltip(
        placeQuotaTooltip({
          anchor, width, height, viewportWidth, viewportHeight, side: 'right', gap: TOOLTIP_SIDE_GAP,
        }),
        anchor, panel,
      )
      const preferredRect = {
        left: preferred.left,
        right: preferred.left + preferred.width,
        top: preferred.top,
        bottom: preferred.top + preferred.height,
      }
      if (panel === null || tools === null || !rectanglesOverlap(preferredRect, tools, 4)) return preferred
      const margin = TOOLTIP_MARGIN
      const inset = CARD_INSET
      const gap = 6
      const minLeft = Math.max(margin, panel.left + inset)
      const maxLeft = Math.min(viewportWidth - margin - width, panel.right - inset - width)
      const anchorCenter = (anchor.left + anchor.right) / 2
      const left = Math.max(minLeft, Math.min(anchorCenter - width / 2, maxLeft))
      const top = anchor.bottom + gap
      if (left <= maxLeft && left + width <= viewportWidth - margin && top + height <= viewportHeight - margin) {
        return { left, top, side: 'bottom', width, height, overflow: false }
      }
      return placeQuotaTooltip({ anchor, width, height, viewportWidth, viewportHeight, side: 'bottom', gap })
    }

    /**
     * The frame reference is laid out flush with the account launcher's rounded
     * frame. Copy that live border box onto the card: the same left edge and width
     * keep the card aligned at every sidebar width, independently of the shorter
     * centered progress track inside it. Its vertical shift also carries the
     * card with the progress track while the outer footer gaps stay balanced.
     */
    function placeQuotaCard({ anchor, viewportHeight }) {
      const width = Number.isFinite(anchor.width) ? anchor.width : anchor.right - anchor.left
      return {
        left: anchor.left,
        bottom: viewportHeight - anchor.top + PANEL_GAP,
        width: Math.max(0, width),
      }
    }

    function formatDateTime(ms) {
      const date = new Date(ms)
      if (!Number.isFinite(date.getTime())) return '—'
      const pad = value => String(value).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    /**
     * Open the fixed Qianwen console URL in the system browser. On DSH Desktop the
     * main window routes HTTP(S) popups to shell.openExternal and denies in-app windows.
     */
    function openQianwenInBrowser(openImpl) {
      const opener = typeof openImpl === 'function'
        ? openImpl
        : typeof window !== 'undefined' && typeof window.open === 'function'
          ? (url, target, features) => window.open(url, target, features)
          : null
      if (opener === null) return false
      try {
        opener(TARGET_URL, '_blank', 'noopener,noreferrer')
        return true
      } catch {
        return false
      }
    }

    /** Threshold semantics: below 20% warns; below 10% is critical. */
    function toneFor(data, hasError) {
      if (hasError || !data) return 'muted'
      const percent = clampFraction(data.remainingFraction) * 100
      if (percent < 10) return 'critical'
      if (percent < 20) return 'warning'
      return 'normal'
    }

    function apiError(code, field) {
      const failure = new Error(code)
      failure.code = code
      failure.field = field
      return failure
    }

    function transportFailure(error) {
      return { code: error?.code ?? 'HOST_UNREACHABLE' }
    }

    async function requestApi(path, options = {}) {
      const method = options.method ?? 'GET'
      const headers = { Accept: 'application/json' }
      if (method !== 'GET') headers['X-DSH-Qwen-Usage'] = '1'
      if (options.body !== undefined) headers['Content-Type'] = 'application/json'
      let response
      try {
        response = await fetch(`${API_BASE}${path}`, {
          method,
          headers,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
          credentials: 'same-origin',
          cache: 'no-store',
          signal: options.signal,
        })
      } catch (error) {
        if (error?.name === 'AbortError') throw error
        throw apiError('HOST_UNREACHABLE')
      }
      let payload
      try {
        payload = await response.json()
      } catch {
        const code = response.status === 401 || response.status === 403 || response.status === 404
          ? 'HOST_UNREACHABLE'
          : 'HOST_ERROR'
        throw apiError(code)
      }
      if (!response.ok || payload?.ok !== true) {
        throw apiError(payload?.error?.code ?? 'HOST_ERROR', payload?.error?.field)
      }
      return payload
    }

    function saveErrorText(t, error) {
      if (error?.code === 'INVALID_COOKIE') return t('invalidCookie')
      if (error?.code === 'INVALID_INTERVAL') return t('invalidInterval')
      return t('saveFailed')
    }

    /** Validate the settings form before building the request body. */
    function parseSettingsDraft({ configured, cookieDraft, intervalDraft }) {
      const cookie = cookieDraft.trim()
      if (!configured && cookie === '') return { errorKey: 'cookieRequired', focusCookie: true }
      const refreshIntervalSeconds = Number(intervalDraft)
      if (!Number.isInteger(refreshIntervalSeconds)
        || refreshIntervalSeconds < MIN_INTERVAL
        || refreshIntervalSeconds > MAX_INTERVAL) {
        return { errorKey: 'invalidInterval' }
      }
      if (cookie !== '' && !COOKIE_PAIR_PATTERN.test(cookie.replace(/^Cookie\s*:\s*/i, ''))) {
        return { errorKey: 'invalidCookie' }
      }
      const body = { refreshIntervalSeconds }
      if (cookie !== '') body.cookie = cookie
      return { body, cookie }
    }

    function isKeyboardFocus(element) {
      return Boolean(element?.matches?.(':focus-visible'))
    }

    function isActivationKey(key) {
      return key === 'Enter' || key === ' ' || key === 'Spacebar'
    }

    function barFocusTargetAfterEscape(activeElement, bar, root, panel) {
      if (bar === null || bar === undefined || activeElement === bar) return null
      const inside = Boolean(root?.contains?.(activeElement) || panel?.contains?.(activeElement))
      return inside ? bar : null
    }

    function useAliveRef() {
      const aliveRef = useRef(true)
      useEffect(() => {
        aliveRef.current = true
        return () => { aliveRef.current = false }
      }, [])
      return aliveRef
    }

    /** Host state, polling, manual refresh, and the client-side transport fallback. */
    function useUsageState(wide) {
      const [hostState, setHostState] = useState(null)
      const [transportError, setTransportError] = useState(null)
      const [localRefreshing, setLocalRefreshing] = useState(false)
      const aliveRef = useAliveRef()
      const loadedRef = useRef(false)
      const latestRevisionRef = useRef(-1)
      const localRefreshingRef = useRef(false)

      const acceptState = useCallback(next => {
        if (next === null || typeof next !== 'object' || typeof next.revision !== 'number') return
        loadedRef.current = true
        if (next.revision > latestRevisionRef.current) {
          latestRevisionRef.current = next.revision
          setHostState(next)
        }
        setTransportError(null)
      }, [])

      useEffect(() => {
        if (!wide) return undefined
        let cancelled = false
        const controller = new AbortController()
        loadedRef.current = false
        setTransportError(null)
        const load = async initial => {
          try {
            const json = await requestApi('/state', { signal: controller.signal })
            if (cancelled || !aliveRef.current) return
            acceptState(json.state)
          } catch (error) {
            if (cancelled || error?.name === 'AbortError' || !aliveRef.current) return
            if (initial && !loadedRef.current) {
              setTransportError(transportFailure(error))
            }
          }
        }
        void load(true)
        const timer = window.setInterval(() => { if (!document.hidden) void load(false) }, POLL_INTERVAL_MS)
        const onVisible = () => { if (!document.hidden) void load(false) }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          cancelled = true
          controller.abort()
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [wide, acceptState])

      const manualRefresh = useCallback(async () => {
        if (localRefreshingRef.current) return
        localRefreshingRef.current = true
        if (aliveRef.current) {
          setLocalRefreshing(true)
          setTransportError(null)
        }
        try {
          const json = await requestApi('/refresh', { method: 'POST' })
          if (aliveRef.current) acceptState(json.state)
        } catch (error) {
          if (aliveRef.current && error?.name !== 'AbortError') {
            setTransportError(transportFailure(error))
          }
        } finally {
          localRefreshingRef.current = false
          if (aliveRef.current) setLocalRefreshing(false)
        }
      }, [acceptState])

      return { hostState, transportError, localRefreshing, acceptState, manualRefresh }
    }

    /** Hover, keyboard focus, pinning, dismiss gestures, and card placement. */
    function useDetailsPanel({ wide, blocked, frameRef, rootRef }) {
      const [hovered, setHovered] = useState(false)
      const [focused, setFocused] = useState(false)
      const [pinned, setPinned] = useState(false)
      const [position, setPosition] = useState(null)
      const closeTimerRef = useRef(null)

      const cancelClose = useCallback(() => {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current)
          closeTimerRef.current = null
        }
      }, [])
      const resetDetails = useCallback(() => {
        cancelClose()
        setHovered(false)
        setFocused(false)
        setPinned(false)
      }, [cancelClose])
      const enterHover = useCallback(() => {
        if (!wide || blocked) return
        cancelClose()
        setHovered(true)
      }, [wide, blocked, cancelClose])
      const leaveHover = useCallback(() => {
        if (blocked) return
        cancelClose()
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null
          setHovered(false)
        }, HOVER_CLOSE_DELAY_MS)
      }, [blocked, cancelClose])
      const togglePinned = useCallback(() => {
        setPinned(value => !value)
      }, [])

      useEffect(() => () => cancelClose(), [cancelClose])
      useEffect(() => {
        if (!wide) resetDetails()
      }, [wide, resetDetails])

      const open = wide && !blocked && (hovered || focused || pinned)

      useLayoutEffect(() => {
        if (!open) {
          setPosition(null)
          return undefined
        }
        const update = () => {
          const frame = frameRef.current
          if (frame === null) return
          const rect = frame.getBoundingClientRect()
          const next = placeQuotaCard({
            anchor: rect,
            viewportHeight: window.innerHeight,
          })
          setPosition(previous => previous !== null
            && previous.left === next.left && previous.bottom === next.bottom
            && previous.width === next.width ? previous : next)
        }
        update()
        window.addEventListener('resize', update)
        window.addEventListener('scroll', update, true)
        let observer = null
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(update)
          const frame = frameRef.current
          if (frame !== null) observer.observe(frame)
          const root = rootRef.current
          if (root !== null) observer.observe(root)
        }
        return () => {
          window.removeEventListener('resize', update)
          window.removeEventListener('scroll', update, true)
          if (observer !== null) observer.disconnect()
        }
      }, [open, wide, frameRef, rootRef])

      return {
        open, position, pinned, setFocused, setPinned,
        enterHover, leaveHover, togglePinned, resetDetails,
      }
    }

    /**
     * The shared footer-action list is a horizontal flex row and the shipped Cordis
     * panel is flex:none / 100% wide. Let this one owning row wrap so both stay inside
     * the sidebar, restoring the host's inline value on collapse or unload.
     */
    function useWrapAncestor(rootRef, enabled) {
      useLayoutEffect(() => {
        if (!enabled) return undefined
        const own = rootRef.current
        if (own === null) return undefined
        let row = null
        let candidate = own.parentElement
        for (let depth = 0; candidate !== null && depth < MAX_ANCESTOR_DEPTH; depth += 1, candidate = candidate.parentElement) {
          const style = window.getComputedStyle(candidate)
          if (style.display === 'flex' && !style.flexDirection.startsWith('column')) {
            row = candidate
            break
          }
        }
        if (row === null) return undefined
        const previous = row.style.flexWrap
        row.style.flexWrap = 'wrap'
        return () => {
          if (row.isConnected) row.style.flexWrap = previous
        }
      }, [enabled, rootRef])
    }

    function Metrics({ t, data }) {
      return h('dl', { className: 'qwu-metrics' },
        h('dt', null, t('resetTime')),
        h('dd', null, formatDateTime(data.resetAtMs)),
        h('dt', null, t('updatedAt')),
        h('dd', null, formatDateTime(data.fetchedAt)))
    }

    /**
     * The percentage stays in the card; its detailed amount lives in a native-style
     * tooltip portaled to <body>. Keeping the bubble pointer-transparent means the
     * enclosing allowance card never loses hover or receives nested leave events.
     */
    function QuotaAmountTooltip({ t, data }) {
      const percentValue = formatPercentValue(data.remainingFraction)
      const percent = `${percentValue}%`
      const amount = formatAmountText(data)
      const triggerRef = useRef(null)
      const bubbleRef = useRef(null)
      const [hovered, setHovered] = useState(false)
      const [focused, setFocused] = useState(false)
      const [placement, setPlacement] = useState(null)
      const tooltipId = useId()
      const active = amount !== null && (hovered || focused)

      useLayoutEffect(() => {
        if (!active) {
          setPlacement(null)
          return undefined
        }
        const trigger = triggerRef.current
        const bubble = bubbleRef.current
        if (trigger === null || bubble === null) return undefined
        const panel = trigger.closest('[data-qwu-tip]')
        const update = () => {
          const anchor = trigger.getBoundingClientRect()
          const box = bubble.getBoundingClientRect()
          const panelRect = panel === null ? null : panel.getBoundingClientRect()
          const toolsElement = panel === null ? null : panel.querySelector('.qwu-tip-tools')
          const toolsRect = toolsElement === null ? null : toolsElement.getBoundingClientRect()
          const next = placeQuotaAmountTooltip({
            anchor,
            width: box.width,
            height: box.height,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            panel: panelRect,
            tools: toolsRect,
          })
          setPlacement(previous => previous !== null
            && previous.left === next.left && previous.top === next.top
            && previous.side === next.side ? previous : next)
        }
        update()
        window.addEventListener('resize', update)
        window.addEventListener('scroll', update, true)
        let observer = null
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(update)
          observer.observe(bubble)
          observer.observe(trigger)
          if (panel !== null) observer.observe(panel)
        }
        return () => {
          window.removeEventListener('resize', update)
          window.removeEventListener('scroll', update, true)
          if (observer !== null) observer.disconnect()
        }
      }, [active, amount])

      const triggerProps = amount === null ? {} : {
        tabIndex: 0,
        'aria-label': `${t('remainingAmount')} ${percent}`,
        'aria-describedby': active ? tooltipId : undefined,
        onPointerEnter: event => {
          if (event.pointerType === 'touch') return
          setHovered(true)
        },
        onPointerLeave: () => { setHovered(false) },
        onPointerDown: () => { setFocused(false) },
        onFocus: event => {
          if (event.currentTarget.matches?.(':focus-visible')) setFocused(true)
        },
        onBlur: () => { setFocused(false) },
      }

      const bubble = active && typeof document !== 'undefined' ? ReactDOM.createPortal(h('span', {
        ref: bubbleRef,
        id: tooltipId,
        role: 'tooltip',
        className: 'qwu-amount-tip',
        'data-qwu-amount-tip': '',
        'data-side': placement?.side ?? 'right',
        style: placement === null
          ? { left: 0, top: 0, visibility: 'hidden' }
          : { left: `${placement.left}px`, top: `${placement.top}px` },
      }, h('span', { className: 'qwu-amount-tip-label' }, amount)), document.body) : null

      return h(React.Fragment, null,
        h('strong', {
          ref: triggerRef,
          className: 'qwu-tip-percent',
          'data-qwu-amount-trigger': '',
          ...triggerProps,
        }, percentValue, h('span', { className: 'qwu-tip-percent-sign' }, '%')),
        bubble)
    }

    // DSH 0.4.0-rc.1 `settings-outline` Regular artwork (16px, 1px native stroke).
    const GEAR_RING_PATH = 'M8 9.75012C8.9665 9.75012 9.75 8.96662 9.75 8.00012C9.75 7.03362 8.9665 6.25012 8 6.25012C7.0335 6.25012 6.25 7.03362 6.25 8.00012C6.25 8.96662 7.0335 9.75012 8 9.75012Z'
    const GEAR_BODY_PATH = [
      'M13.0107 7.79377C12.9505 7.89401 12.9205 7.94413 12.9205 7.99951C12.9205 8.0549 12.9505 8.10502 13.0106',
      '8.20528L13.9849 9.83006C14.045 9.93029 14.0751 9.9804 14.0751 10.0358C14.0751 10.0911 14.045 10.1413 13.9849',
      '10.2415L13.0037 11.8777C12.9468 11.9726 12.9184 12.0201 12.8725 12.0461C12.8267 12.072 12.7713 12.072 12.6607',
      '12.072H10.6704C10.5598 12.072 10.5045 12.072 10.4586 12.098C10.4128 12.1239 10.3843 12.1714 10.3274',
      '12.2662L9.33825 13.9142C9.28133 14.009 9.25287 14.0564 9.20703 14.0823C9.16118 14.1083 9.10588 14.1083 8.99529',
      '14.1083H7.00486C6.89426 14.1083 6.83896 14.1083 6.79312 14.0823C6.74727 14.0564 6.71881 14.009 6.6619',
      '13.9142L5.67273 12.2662C5.61581 12.1714 5.58735 12.1239 5.54151 12.098C5.49566 12.072 5.44036 12.072 5.32977',
      '12.072H3.33945C3.2288 12.072 3.17347 12.072 3.12761 12.0461C3.08176 12.0201 3.0533 11.9726 2.9964 11.8777L2.0152',
      '10.2415C1.9551 10.1413 1.92505 10.0911 1.92505 10.0358C1.92505 9.9804 1.9551 9.93029 2.0152 9.83006L2.98951',
      '8.20528C3.04963 8.10502 3.07969 8.0549 3.07969 7.99951C3.07968 7.94413 3.04961 7.89401 2.98946 7.79377L2.01529',
      '6.17011C1.95514 6.06987 1.92507 6.01975 1.92507 5.96437C1.92506 5.90899 1.95512 5.85886 2.01524 5.7586L2.9964',
      '4.1224C3.0533 4.0275 3.08176 3.98005 3.12761 3.95408C3.17347 3.92811 3.2288 3.92811 3.33945',
      '3.92811H5.32977C5.44036 3.92811 5.49566 3.92811 5.54151 3.90216C5.58735 3.87621 5.61581 3.82879 5.67273',
      '3.73397L6.6619 2.08599C6.71881 1.99116 6.74727 1.94375 6.79312 1.9178C6.83896 1.89185 6.89426 1.89185 7.00486',
      '1.89185H8.99529C9.10588 1.89185 9.16118 1.89185 9.20703 1.9178C9.25287 1.94375 9.28133 1.99116 9.33825',
      '2.08599L10.3274 3.73397C10.3843 3.82879 10.4128 3.87621 10.4586 3.90216C10.5045 3.92811 10.5598 3.92811 10.6704',
      '3.92811H12.6607C12.7713 3.92811 12.8267 3.92811 12.8725 3.95408C12.9184 3.98005 12.9468 4.0275 13.0037',
      '4.1224L13.9849 5.7586C14.045 5.85886 14.0751 5.90899 14.0751 5.96437C14.0751 6.01975 14.045 6.06987 13.9849',
      '6.17011L13.0107 7.79377Z',
    ].join(' ')

    function iconSvg(attributes, ...children) {
      return h('svg', {
        width: 16,
        height: 16,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1,
        'aria-hidden': 'true',
        focusable: 'false',
        ...attributes,
      }, ...children)
    }

    function ExternalBrowserIcon() {
      return iconSvg({ viewBox: '0 0 16 16', strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M9 1.5H14.5V7', vectorEffect: 'non-scaling-stroke' }),
        h('path', { d: 'M14.5 1.5L7.4 8.6', vectorEffect: 'non-scaling-stroke' }),
        h('path', {
          d: 'M6.9 2.7H3.2C2.26 2.7 1.5 3.46 1.5 4.4V12.8C1.5 13.74 2.26 14.5 3.2 14.5H11.6C12.54 14.5 13.3 13.74 13.3 12.8V9',
          vectorEffect: 'non-scaling-stroke',
        }))
    }

    function SettingsIcon() {
      return iconSvg({ viewBox: '.5 .5 15 15' },
        h('path', { d: GEAR_RING_PATH, stroke: 'currentColor', vectorEffect: 'non-scaling-stroke' }),
        h('path', {
          d: GEAR_BODY_PATH,
          stroke: 'currentColor',
          strokeMiterlimit: 10,
          vectorEffect: 'non-scaling-stroke',
        }))
    }

    function PinIcon({ pinned }) {
      return iconSvg({ viewBox: '0 0 16 16', strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', {
          d: 'M4.1 1.5H11.9L10.8 5.6L14.5 8V9.4H1.5V8L5.2 5.6L4.1 1.5Z',
          fill: pinned ? 'currentColor' : 'none',
          vectorEffect: 'non-scaling-stroke',
        }),
        h('path', { d: 'M8 9.4V14.5', vectorEffect: 'non-scaling-stroke' }))
    }

    function TipTools({ t, pinned, onOpenInBrowser, onSettings, onTogglePinned }) {
      // Icon-only actions expose accessible names through aria-label only. Do not add
      // title attributes: the native browser tooltip on hover is intentionally disabled.
      return h('div', {
        className: 'qwu-tip-tools',
        role: 'group',
        'aria-label': t('actions'),
      },
      h('button', {
        type: 'button',
        className: 'qwu-tool-btn',
        'aria-label': t('openInBrowser'),
        onClick: onOpenInBrowser,
      }, h(ExternalBrowserIcon)),
      h('button', {
        type: 'button',
        className: 'qwu-tool-btn',
        'aria-label': t('openSettings'),
        onClick: onSettings,
      }, h(SettingsIcon)),
      h('button', {
        type: 'button',
        className: 'qwu-tool-btn',
        'aria-label': t('pinToggle'),
        'aria-pressed': pinned ? true : false,
        onClick: onTogglePinned,
      }, h(PinIcon, { pinned: Boolean(pinned) })))
    }

    function TooltipCard({
      t, data, error, loading, refreshing, position, pinned = false,
      onSettings, onOpenInBrowser, onTogglePinned,
      panelRef = null, onMouseEnter, onMouseLeave, onFocus, onBlur, onKeyDown,
    }) {
      const info = error ? describeError(t, error.code) : null
      const tools = h(TipTools, { t, pinned, onOpenInBrowser, onSettings, onTogglePinned })
      let content
      if (info) {
        content = h(React.Fragment, null,
          h('div', { className: 'qwu-tip-bar' },
            h('div', { className: 'qwu-tip-title qwu-tip-title--error' }, info.title),
            tools),
          h('div', { className: 'qwu-tip-guide' }, info.guide),
          // A temporary failure keeps the last good reading readable: with the old amount row
          // removed, the stale percentage and its tooltip are the only place this value survives.
          data ? h(React.Fragment, null,
            h('div', { className: 'qwu-tip-head qwu-tip-head--stale' },
              h('span', { className: 'qwu-tip-caption' }, t('remaining')),
              h(QuotaAmountTooltip, { t, data })),
            h('div', { className: 'qwu-stale' }, t('staleNote'))) : null)
      } else if (loading) {
        content = h(React.Fragment, null,
          h('div', { className: 'qwu-tip-bar' },
            h('div', { className: 'qwu-tip-title' }, t('connecting')),
            tools),
          refreshing ? h('div', { className: 'qwu-tip-guide' }, t('refreshingGuide')) : null)
      } else if (data) {
        content = h('div', { className: 'qwu-tip-bar' },
          h('div', { className: 'qwu-tip-head' },
            h('span', { className: 'qwu-tip-caption' }, t('remaining')),
            h(QuotaAmountTooltip, { t, data })),
          tools)
      }
      return h('div', {
        ref: panelRef,
        className: 'qwu-tip',
        role: 'dialog',
        'aria-label': t('details'),
        'data-qwu-tip': '',
        onMouseEnter,
        onMouseLeave,
        onFocus,
        onBlur,
        onKeyDown,
        style: { left: `${position.left}px`, bottom: `${position.bottom}px`, width: `${position.width}px` },
      },
      h('div', { className: 'qwu-tip-content' },
        content,
        data ? h(Metrics, { t, data }) : null))
    }

    function SettingsDialog({ t, configured, initialInterval, onClose, onAccepted }) {
      const [cookieDraft, setCookieDraft] = useState('')
      const [intervalDraft, setIntervalDraft] = useState(String(initialInterval ?? DEFAULT_INTERVAL))
      const [showCookie, setShowCookie] = useState(false)
      const [busy, setBusy] = useState(false)
      const [feedback, setFeedback] = useState(null)
      const dialogRef = useRef(null)
      const cookieRef = useRef(null)
      const busyRef = useRef(false)
      const aliveRef = useAliveRef()
      const titleId = useId()
      const cookieId = useId()
      const cookieHintId = useId()
      const intervalId = useId()
      const intervalHintId = useId()

      useEffect(() => {
        const focusTimer = window.setTimeout(() => { cookieRef.current?.focus() }, DIALOG_FOCUS_DELAY_MS)
        const onKeyDown = event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            if (busyRef.current) return
            event.preventDefault()
            onClose()
            return
          }
          if (event.key !== 'Tab') return
          const dialog = dialogRef.current
          if (dialog === null) return
          const focusable = [...dialog.querySelectorAll('textarea:not([disabled]), input:not([disabled]), button:not([disabled]), a[href]')]
            .filter(element => element.getClientRects().length > 0)
          if (focusable.length === 0) {
            event.preventDefault()
            dialog.focus({ preventScroll: true })
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (document.activeElement === dialog || !dialog.contains(document.activeElement)) {
            event.preventDefault()
            const target = event.shiftKey ? last : first
            target.focus()
            return
          }
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.clearTimeout(focusTimer)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [onClose])

      useEffect(() => {
        if (busy) dialogRef.current?.focus({ preventScroll: true })
      }, [busy])

      const submit = async event => {
        event.preventDefault()
        if (busyRef.current) return
        const draft = parseSettingsDraft({ configured, cookieDraft, intervalDraft })
        if (draft.errorKey !== undefined) {
          setFeedback({ kind: 'error', text: t(draft.errorKey) })
          if (draft.focusCookie) cookieRef.current?.focus()
          return
        }
        const { body, cookie } = draft
        busyRef.current = true
        setBusy(true)
        setFeedback(null)
        try {
          const json = await requestApi('/settings', { method: 'POST', body })
          if (!aliveRef.current) return
          onAccepted(json.state)
          if (json.state?.error) {
            const saved = cookie === '' ? t('settingsSavedNotVerified') : t('savedNotVerified')
            if (cookie !== '') setCookieDraft('')
            setFeedback({ kind: 'error', text: `${saved} ${describeError(t, json.state.error.code).title}` })
          } else {
            onClose()
          }
        } catch (error) {
          if (!aliveRef.current) return
          setFeedback({ kind: 'error', text: saveErrorText(t, error) })
        } finally {
          busyRef.current = false
          if (aliveRef.current) setBusy(false)
        }
      }

      return h('div', {
        className: 'qwu-backdrop',
        onMouseDown: event => {
          if (event.target !== event.currentTarget) return
          if (!busyRef.current) {
            onClose()
            return
          }
          event.preventDefault()
          dialogRef.current?.focus({ preventScroll: true })
        },
      },
      h('div', {
        ref: dialogRef, className: 'qwu-dialog', role: 'dialog', 'aria-modal': 'true',
        'aria-labelledby': titleId, 'aria-busy': busy, 'data-qwu-settings': '', tabIndex: -1,
      },
      h('div', { className: 'qwu-dialog-head' },
        h('h2', { id: titleId, className: 'qwu-dialog-title' }, t('settingsTitle')),
        h('button', {
          type: 'button', className: 'qwu-icon-btn', 'aria-label': t('close'), disabled: busy,
          onClick: onClose,
        }, '×')),
      h('form', { className: 'qwu-form', onSubmit: submit, noValidate: true },
        h('div', { className: 'qwu-field' },
          h('div', { className: 'qwu-field-head' },
            h('label', { htmlFor: cookieId, className: 'qwu-label' }, t('cookieLabel')),
            h('span', { className: `qwu-badge${configured ? ' qwu-badge--ok' : ''}` },
              configured ? t('cookieSavedBadge') : t('cookieMissingBadge'))),
          h('div', { className: 'qwu-secret-wrap' },
            h('textarea', {
              ref: cookieRef, id: cookieId, className: 'qwu-textarea', rows: 4,
              value: cookieDraft, disabled: busy, spellCheck: false, autoComplete: 'off',
              'aria-describedby': cookieHintId,
              placeholder: configured ? t('cookieSavedPlaceholder') : t('cookiePlaceholder'),
              style: showCookie ? undefined : { WebkitTextSecurity: 'disc' },
              onChange: event => setCookieDraft(event.target.value),
            }),
            h('button', {
              type: 'button', className: 'qwu-reveal', 'aria-pressed': showCookie,
              disabled: busy, onClick: () => setShowCookie(value => !value),
            }, showCookie ? t('hide') : t('show'))),
          h('p', { id: cookieHintId, className: 'qwu-help' }, t('cookieHint'))),
        h('div', { className: 'qwu-field' },
          h('label', { htmlFor: intervalId, className: 'qwu-label' }, t('intervalLabel')),
          h('input', {
            id: intervalId, className: 'qwu-input', type: 'number', inputMode: 'numeric',
            min: MIN_INTERVAL, max: MAX_INTERVAL, step: 1, value: intervalDraft, disabled: busy,
            'aria-describedby': intervalHintId,
            onChange: event => setIntervalDraft(event.target.value),
          }),
          h('p', { id: intervalHintId, className: 'qwu-help' }, t('intervalHint'))),
        feedback ? h('div', {
          className: `qwu-feedback qwu-feedback--${feedback.kind}`, role: feedback.kind === 'error' ? 'alert' : 'status',
        }, feedback.text) : null,
        h('div', { className: 'qwu-dialog-actions' },
          h('button', { type: 'button', className: 'qwu-btn', disabled: busy, onClick: onClose }, t('cancel')),
          h('button', { type: 'submit', className: 'qwu-btn qwu-btn--primary', disabled: busy },
            busy ? t('saving') : t('save')))))
      )
    }

    function QwenUsageBar({ wide, t }) {
      const [settingsOpen, setSettingsOpen] = useState(false)
      const rootRef = useRef(null)
      const frameRef = useRef(null)
      const panelRef = useRef(null)
      const barRef = useRef(null)
      const ignoreFocusRef = useRef(false)
      const tr = typeof t === 'function' ? t : key => zh[key] ?? key

      const { hostState, transportError, localRefreshing, acceptState, manualRefresh } = useUsageState(wide)
      const {
        open: infoOpen,
        position,
        pinned,
        setFocused,
        setPinned,
        enterHover,
        leaveHover,
        togglePinned,
        resetDetails,
      } = useDetailsPanel({ wide, blocked: settingsOpen, frameRef, rootRef })

      useWrapAncestor(rootRef, wide)

      const closeSettings = useCallback(() => {
        setSettingsOpen(false)
        window.setTimeout(() => {
          const bar = barRef.current
          if (bar?.isConnected) bar.focus({ preventScroll: true })
        }, 0)
      }, [])
      const openSettings = useCallback(() => {
        resetDetails()
        setSettingsOpen(true)
      }, [resetDetails])
      const openInBrowser = useCallback(() => {
        openQianwenInBrowser()
      }, [])
      const releaseFocusGuard = useCallback(() => {
        window.setTimeout(() => { ignoreFocusRef.current = false }, 0)
      }, [])
      const handleBlur = useCallback(event => {
        const next = event.relatedTarget
        if (rootRef.current?.contains(next) || panelRef.current?.contains(next)) return
        setFocused(false)
      }, [setFocused])
      const handlePanelFocus = useCallback(event => {
        if (isKeyboardFocus(event.target)) setFocused(true)
      }, [setFocused])
      const handlePanelKeyDown = useCallback(event => {
        if (isActivationKey(event.key)) setFocused(true)
      }, [setFocused])

      useEffect(() => {
        if (wide) return
        resetDetails()
        setSettingsOpen(false)
      }, [wide, resetDetails])

      useEffect(() => {
        if (!infoOpen) return undefined
        const onKeyDown = event => {
          if (event.key !== 'Escape') return
          const bar = barRef.current
          const target = barFocusTargetAfterEscape(
            document.activeElement, bar, rootRef.current, panelRef.current,
          )
          resetDetails()
          if (target !== null) {
            ignoreFocusRef.current = true
            target.focus({ preventScroll: true })
            releaseFocusGuard()
          }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => { document.removeEventListener('keydown', onKeyDown) }
      }, [infoOpen, resetDetails, releaseFocusGuard])

      const error = transportError ?? hostState?.error ?? null
      const data = hostState?.data ?? null
      const loading = data === null && error === null
      const refreshing = localRefreshing || Boolean(hostState?.refreshing)
      const tone = loading ? 'loading' : toneFor(data, error !== null)
      const fillPercent = data !== null
        ? clampFraction(data.remainingFraction) * 100
        : loading ? 34 : 100

      if (!wide) return null

      let ariaLabel
      if (error) {
        ariaLabel = `${tr('ariaTitle')}: ${describeError(tr, error.code).title}. ${tr('clickRefresh')}`
      } else if (data) {
        ariaLabel = `${tr('ariaTitle')} ${formatPercent(data.remainingFraction)}. ${tr('clickRefresh')}`
      } else {
        ariaLabel = `${tr('ariaTitle')}: ${refreshing ? tr('refreshing') : tr('connecting')}`
      }

      return h(React.Fragment, null,
        h('style', { key: 'qwu-style' }, STYLES),
        h('div', {
          ref: rootRef,
          className: 'qwu-root',
          'data-qwu-root': '',
          'data-tone': tone,
          'data-refreshing': refreshing ? 'true' : 'false',
          onMouseEnter: enterHover,
          onMouseLeave: leaveHover,
          onBlur: handleBlur,
        },
        h('div', { ref: frameRef, className: 'qwu-frame', 'data-qwu-frame': '' },
          h('button', {
            ref: barRef,
            type: 'button',
            className: 'qwu-hit',
            'aria-label': ariaLabel,
            'aria-busy': refreshing ? 'true' : undefined,
            'aria-haspopup': 'dialog',
            onClick: () => { void manualRefresh() },
            onPointerDown: () => {
              ignoreFocusRef.current = true
              setFocused(false)
              releaseFocusGuard()
            },
            onFocus: event => {
              if (ignoreFocusRef.current) {
                ignoreFocusRef.current = false
                return
              }
              if (isKeyboardFocus(event.currentTarget)) setFocused(true)
            },
            onContextMenu: event => {
              event.preventDefault()
              setPinned(true)
            },
            onKeyDown: event => {
              if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
                event.preventDefault()
                setPinned(true)
              }
            },
          },
          h('span', { className: 'qwu-track', 'aria-hidden': 'true' },
            h('span', { className: 'qwu-fill', style: { width: `${fillPercent}%` } })))),
        infoOpen && position !== null ? h(TooltipCard, {
          t: tr, data, error, loading, refreshing, position,
          pinned,
          panelRef,
          onMouseEnter: enterHover,
          onMouseLeave: leaveHover,
          onFocus: handlePanelFocus,
          onBlur: handleBlur,
          onKeyDown: handlePanelKeyDown,
          onSettings: openSettings,
          onOpenInBrowser: openInBrowser,
          onTogglePinned: togglePinned,
        }) : null),
        settingsOpen ? h(SettingsDialog, {
          t: tr,
          configured: Boolean(hostState?.configured),
          initialInterval: hostState?.settings?.refreshIntervalSeconds ?? DEFAULT_INTERVAL,
          onClose: closeSettings,
          onAccepted: acceptState,
        }) : null)
    }

    const STYLES = `
/* Footer progress bar and shared theme variables. */
.qwu-root {
  --qwu-accent-start: var(--dsw-alias-state-business-primary, #4176e6);
  --qwu-accent-end: var(--dsw-alias-state-done-primary, #7c3aed);
  --qwu-warning: var(--dsw-alias-state-warn-label, #dd8629);
  --qwu-critical: var(--dsw-alias-state-error-primary, #ec1313);
  --qwu-muted: var(--dsw-alias-label-secondary, #61666b);
  flex: 0 0 100%;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  /* The footer row is 2px wider than the account launcher frame on each side.
     Matching that gutter makes .qwu-frame exactly as wide as the avatar frame;
     the shorter progress track centers itself inside that fluid reference. */
  margin: 0;
  padding: 4px 2px 6px;
  display: flex;
  justify-content: center;
  order: 10;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  pointer-events: none;
}
.qwu-root *, .qwu-tip *, .qwu-dialog * { box-sizing: border-box; }
.qwu-dialog {
  --qwu-link: color-mix(in srgb, var(--dsw-alias-link, #4176e6) 84%, var(--dsw-alias-label-primary, #0f1115));
}
.qwu-frame {
  /* DSH's account launcher sits 10px above the sidebar bottom (6px sidebar
     padding + 4px launcher-row margin) and 4px below this footer slot. Moving
     the reference down 8px puts the visible 4px track 10px above the launcher
     top as well, with the 20px hit box still clearing the launcher by 2px. */
  position: relative;
  top: 8px;
  flex: 1 1 100%;
  width: 100%;
  min-width: 0;
  display: flex;
  justify-content: center;
}
.qwu-hit {
  appearance: none;
  -webkit-appearance: none;
  display: flex;
  align-items: center;
  width: 88%;
  height: 20px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  cursor: pointer;
  color: inherit;
  font: inherit;
  outline: none;
  pointer-events: auto;
}
.qwu-track {
  position: relative;
  display: block;
  width: 100%;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary, #1f2937) 11%, transparent);
  transition: background-color .2s ease;
}
.qwu-fill {
  position: relative;
  display: block;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--qwu-accent-start), var(--qwu-accent-end));
  transition: width .38s cubic-bezier(.22, .8, .3, 1), opacity .2s ease, background .2s ease;
}
.qwu-root[data-tone='warning'] .qwu-fill { background: var(--qwu-warning); }
.qwu-root[data-tone='critical'] .qwu-fill { background: var(--qwu-critical); }
.qwu-root[data-tone='muted'] .qwu-fill { background: var(--qwu-muted); opacity: .85; }
.qwu-root[data-tone='loading'] .qwu-fill { background: var(--qwu-muted); opacity: .65; }
.qwu-root[data-refreshing='true'] .qwu-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .58), transparent);
  transform: translateX(-105%);
  animation: qwu-shimmer 1.2s ease-in-out infinite;
}
.qwu-hit:focus-visible .qwu-track {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 58%, transparent);
}
@keyframes qwu-shimmer { to { transform: translateX(105%); } }

/* Hover/focus details card and its three icon actions. */
.qwu-tip {
  position: fixed;
  z-index: 80;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 9px 11px 9px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .25));
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #ffffff));
  color: var(--dsw-alias-label-primary, #1f2937);
  box-shadow: none;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.5;
  text-align: left;
  overflow-wrap: anywhere;
  pointer-events: auto;
  animation: qwu-tip-in .12s ease-out;
}
.qwu-tip-content {
  width: 100%;
  min-width: 0;
}
@keyframes qwu-tip-in { from { opacity: 0; transform: translateY(3px); } }
.qwu-tip-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.qwu-tip-head { display: flex; align-items: baseline; flex-wrap: wrap; flex: 1 1 auto; min-width: 0; gap: 2px 6px; }
.qwu-tip-caption {
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.qwu-tip-percent {
  color: var(--dsw-alias-label-primary, #1f2937);
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -.03em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  border-radius: 4px;
  cursor: default;
  outline: none;
}
.qwu-tip-percent-sign {
  margin-inline-start: 1px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 12px;
}
.qwu-tip-percent:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4176e6);
  outline-offset: 2px;
}
.qwu-tip-tools {
  display: flex;
  align-items: center;
  flex: none;
  gap: 2px;
  margin-inline-start: auto;
}
.qwu-tool-btn {
  appearance: none;
  -webkit-appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 4px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #81858c);
  font: inherit;
  line-height: 0;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;
}
.qwu-tool-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary, #1f2937) 7%, transparent));
  color: var(--dsw-alias-label-primary, #1f2937);
}
.qwu-tool-btn:active:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-active, color-mix(in srgb, var(--dsw-alias-label-primary, #1f2937) 11%, transparent));
  color: var(--dsw-alias-label-primary, #1f2937);
}
.qwu-tool-btn[aria-pressed='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 12%, transparent);
  color: var(--dsw-alias-state-business-primary, #4176e6);
}
.qwu-tool-btn[aria-pressed='true']:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 18%, transparent);
  color: var(--dsw-alias-state-business-primary, #4176e6);
}
.qwu-tool-btn[aria-pressed='true']:active:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 22%, transparent);
  color: var(--dsw-alias-state-business-primary, #4176e6);
}
.qwu-tool-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4176e6);
  outline-offset: -2px;
}
.qwu-tool-btn > svg { display: block; flex: none; width: 16px; height: 16px; pointer-events: none; }
/* Body-portaled amount tooltip for the percentage. Follows DSH's native portaled
   Tooltip: same tokens, metrics, compact padding and
   motion, plus a restrained soft shadow for this nested reading. It lives under
   <body> at the native portal layer, above the card (80). */
.qwu-amount-tip {
  position: fixed;
  z-index: 1100;
  display: inline-flex;
  align-items: safe center;
  width: max-content;
  box-sizing: border-box;
  max-width: min(50vw, calc(100vw - 24px));
  max-height: calc(100vh - 24px);
  overflow: auto;
  padding: 3px 7px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-tooltip-bg, #2c2c2e);
  color: var(--dsw-alias-tooltip-label, #ffffff);
  box-shadow: 0 4px 14px rgba(0, 0, 0, .18);
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  letter-spacing: normal;
  text-align: left;
  white-space: pre-line;
  overflow-wrap: break-word;
  pointer-events: none;
  animation: qwu-amount-tip-in 150ms var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
}
.qwu-amount-tip-label { min-width: 0; }
.qwu-tip-head--stale { margin-top: 6px; }
@keyframes qwu-amount-tip-in { from { opacity: 0; } }
.qwu-tip-title { flex: 1 1 auto; min-width: 0; font-size: 13px; font-weight: 600; line-height: 1.4; }
.qwu-tip-title--error { color: var(--dsw-alias-label-primary, #1f2937); }
.qwu-tip-guide { margin-top: 2px; color: var(--dsw-alias-label-secondary, #6b7280); font-size: 12px; line-height: 1.55; }
.qwu-stale {
  display: inline-block;
  margin-top: 5px;
  padding: 1px 6px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .3));
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 10.5px;
  font-weight: 500;
}
.qwu-metrics {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 5px 10px;
  margin: 7px 0 0;
}
.qwu-metrics dt {
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 12px;
  font-weight: 400;
  white-space: nowrap;
}
.qwu-metrics dd {
  margin: 0;
  min-width: 0;
  color: var(--dsw-alias-label-primary, #1f2937);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: normal;
  overflow-wrap: anywhere;
}
/* Settings dialog. */
.qwu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(10, 14, 24, .34);
  animation: qwu-fade-in .14s ease-out;
}
@keyframes qwu-fade-in { from { opacity: 0; } }
.qwu-dialog {
  width: min(444px, 100%);
  max-height: calc(100vh - 32px);
  overflow: auto;
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .25));
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #ffffff));
  color: var(--dsw-alias-label-primary, #1f2937);
  box-shadow: 0 22px 68px rgba(0, 0, 0, .28);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  text-align: left;
}
.qwu-dialog:focus { outline: none; }
.qwu-dialog-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.qwu-dialog-title { margin: 0; font-size: 16px; font-weight: 650; line-height: 1.35; letter-spacing: -.01em; }
.qwu-icon-btn {
  appearance: none;
  flex: none;
  width: 28px;
  height: 28px;
  margin: -4px -5px 0 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font: inherit;
  font-size: 20px;
  line-height: 24px;
  cursor: pointer;
}
.qwu-icon-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary, #1f2937) 7%, transparent); color: var(--dsw-alias-label-primary, #1f2937); }
.qwu-form { display: flex; flex-direction: column; gap: 14px; margin-top: 16px; }
.qwu-field { display: flex; flex-direction: column; gap: 6px; }
.qwu-field-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.qwu-label { color: var(--dsw-alias-label-primary, #1f2937); font-size: 12px; font-weight: 600; }
.qwu-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .3));
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 17px;
}
.qwu-badge--ok {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #1f9d68) 38%, transparent);
  color: var(--dsw-alias-label-primary, #1f2937);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #1f9d68) 8%, transparent);
}
.qwu-secret-wrap { position: relative; }
.qwu-textarea, .qwu-input {
  display: block;
  width: 100%;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .32));
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, rgba(128, 128, 128, .06));
  color: var(--dsw-alias-label-primary, #1f2937);
  font: inherit;
  outline: none;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.qwu-textarea { min-height: 92px; padding: 9px 64px 9px 10px; resize: vertical; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11.5px; line-height: 1.55; }
.qwu-input { height: 36px; padding: 0 10px; font-size: 13px; font-variant-numeric: tabular-nums; }
.qwu-textarea::placeholder { color: var(--dsw-alias-label-secondary, #6b7280); opacity: .78; }
.qwu-textarea:focus, .qwu-input:focus {
  border-color: var(--dsw-alias-state-business-primary, #4176e6);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 24%, transparent);
}
.qwu-textarea:disabled, .qwu-input:disabled { opacity: .62; }
.qwu-reveal {
  appearance: none;
  position: absolute;
  top: 6px;
  right: 6px;
  min-height: 24px;
  padding: 2px 7px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--qwu-link);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}
.qwu-reveal:hover:not(:disabled) { background: color-mix(in srgb, var(--qwu-link) 12%, transparent); }
.qwu-help { margin: 0; color: var(--dsw-alias-label-secondary, #6b7280); font-size: 11px; line-height: 1.6; }
.qwu-feedback { padding: 8px 10px; border-radius: 8px; font-size: 12px; line-height: 1.5; }
.qwu-feedback--error {
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5484d) 7%, transparent);
  color: var(--dsw-alias-label-primary, #1f2937);
  font-weight: 500;
}
.qwu-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
.qwu-btn {
  appearance: none;
  min-height: 34px;
  padding: 6px 14px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .34));
  border-radius: 9px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2937);
  font: inherit;
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
}
.qwu-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary, #1f2937) 6%, transparent); }
.qwu-btn--primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, #0f1115);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
}
.qwu-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #43454a); }
.qwu-btn:focus-visible, .qwu-icon-btn:focus-visible, .qwu-reveal:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4176e6); outline-offset: 2px; }
.qwu-btn:disabled { opacity: .58; cursor: default; }
@media (prefers-reduced-motion: reduce) {
  .qwu-fill, .qwu-tip, .qwu-tool-btn, .qwu-amount-tip, .qwu-backdrop { animation: none !important; transition: none !important; }
  .qwu-root[data-refreshing='true'] .qwu-fill::after { animation: none; opacity: .35; transform: none; }
}
`

    return {
      inject: ['slots', 'locale'],
      // Deterministic presentation helpers for the Node test suite; not part of the plugin contract.
      __test: {
        zh, en, ERROR_CODES, formatCredits, formatPercent, formatPercentValue, formatAmountText, openQianwenInBrowser,
        isKeyboardFocus, isActivationKey, barFocusTargetAfterEscape,
        placeQuotaTooltip, containQuotaTooltip, placeQuotaAmountTooltip, placeQuotaCard,
        PANEL_GAP, TARGET_URL, Metrics, QuotaAmountTooltip, ExternalBrowserIcon, SettingsIcon, PinIcon,
        TipTools, TooltipCard, STYLES,
      },
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'qwen-usage: dictionaries')
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'qwen-usage',
          order: 10,
          locale: NS,
        }, QwenUsageBar))
      },
    }
  },
})
