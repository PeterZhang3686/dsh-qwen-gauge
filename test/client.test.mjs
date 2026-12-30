import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let registration = null
  const context = vm.createContext({
    window: { __ModuleLoader__: { load(definition) { registration = definition } } },
  })
  vm.runInContext(source, context, { filename: 'client.js' })
  assert.equal(registration.id, '@local/dsh-qwen-usage')
  const React = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
    },
  }
  const ReactDOM = {
    createPortal(node, target) { return { portal: node, target } },
  }
  const plugin = registration.factory(name => {
    if (name === 'react') return React
    if (name === 'react-dom') return ReactDOM
    throw new Error(`unexpected browser module: ${name}`)
  })
  return { plugin, source, internals: plugin.__test }
}

const { internals, plugin, source } = loadClient()

const sampleData = {
  remaining: 18918.49,
  used: 1081.51,
  total: 20000,
  remainingFraction: 0.9459245,
  remainingPercent: 94.59245,
  resetAtMs: new Date(2027, 0, 26, 0, 0, 0).getTime(),
  fetchedAt: new Date(2026, 11, 27, 19, 53, 49).getTime(),
}
const translate = key => `[${key}]`

function containsElement(node, predicate) {
  if (Array.isArray(node)) return node.some(child => containsElement(child, predicate))
  if (node === null || typeof node !== 'object') return false
  if (predicate(node)) return true
  return Array.isArray(node.children) && node.children.some(child => containsElement(child, predicate))
}

function containsNativeTitle(node) {
  if (Array.isArray(node)) return node.some(containsNativeTitle)
  if (node === null || typeof node !== 'object') return false
  if (node.type === internals.TipTools) return containsNativeTitle(internals.TipTools(node.props))
  if (node.type === 'title') return true
  if (typeof node.type === 'string' && Object.prototype.hasOwnProperty.call(node.props ?? {}, 'title')) return true
  return Array.isArray(node.children) && node.children.some(containsNativeTitle)
}

function findElement(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate)
      if (found !== null) return found
    }
    return null
  }
  if (node === null || typeof node !== 'object') return null
  if (predicate(node)) return node
  if (!Array.isArray(node.children)) return null
  for (const child of node.children) {
    const found = findElement(child, predicate)
    if (found !== null) return found
  }
  return null
}

function collectText(node, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectText(child, out)
    return out
  }
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node))
    return out
  }
  if (node === null || typeof node !== 'object' || typeof node.type === 'function') return out
  if (Array.isArray(node.children)) {
    for (const child of node.children) collectText(child, out)
  }
  return out
}

function hasClass(node, className) {
  if (Array.isArray(node)) return node.some(child => hasClass(child, className))
  if (node === null || typeof node !== 'object') return false
  if (String(node.props?.className ?? '').split(/\s+/).includes(className)) return true
  return Array.isArray(node.children) && node.children.some(child => hasClass(child, className))
}

function collectFocusables(node, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectFocusables(child, out)
    return out
  }
  if (node === null || typeof node !== 'object') return out
  if (node.type === internals.TipTools) return collectFocusables(internals.TipTools(node.props), out)
  if (node.type === internals.Metrics) return collectFocusables(internals.Metrics(node.props), out)
  if (node.type === internals.QuotaAmountTooltip) {
    out.push({ tag: 'amount-trigger', label: 'amount-trigger' })
    return out
  }
  if (typeof node.type === 'string') {
    const focusable = node.type === 'button'
      || (node.type === 'a' && node.props?.href !== undefined)
      || ['input', 'select', 'textarea'].includes(node.type)
      || (typeof node.props?.tabIndex === 'number' && node.props.tabIndex >= 0)
    if (focusable) {
      out.push({
        tag: node.type,
        label: node.props?.['aria-label'] ?? (typeof node.children?.[0] === 'string' ? node.children[0] : ''),
      })
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) collectFocusables(child, out)
  }
  return out
}

function svgPathBounds(paths) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  const include = (px, py) => {
    minX = Math.min(minX, px)
    maxX = Math.max(maxX, px)
    minY = Math.min(minY, py)
    maxY = Math.max(maxY, py)
  }
  for (const d of paths) {
    const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
    let index = 0
    let command = null
    const read = () => Number(tokens[index++])
    while (index < tokens.length) {
      if (/^[A-Za-z]$/.test(tokens[index])) command = tokens[index++]
      if (command === 'Z') {
        x = startX
        y = startY
        continue
      }
      if (command === 'M') {
        x = read()
        y = read()
        startX = x
        startY = y
        include(x, y)
        command = 'L'
      } else if (command === 'L') {
        x = read()
        y = read()
        include(x, y)
      } else if (command === 'H') {
        x = read()
        include(x, y)
      } else if (command === 'V') {
        y = read()
        include(x, y)
      } else if (command === 'C') {
        const x1 = read()
        const y1 = read()
        const x2 = read()
        const y2 = read()
        x = read()
        y = read()
        include(x1, y1)
        include(x2, y2)
        include(x, y)
      } else {
        throw new Error(`unsupported SVG path command: ${command}`)
      }
    }
  }
  return { minX, minY, maxX, maxY }
}

function iconVisibleBounds(icon) {
  const [viewX, viewY, viewWidth, viewHeight] = icon.props.viewBox.trim().split(/\s+/).map(Number)
  const box = svgPathBounds(icon.children.filter(child => child.type === 'path').map(child => child.props.d))
  const scaleX = icon.props.width / viewWidth
  const scaleY = icon.props.height / viewHeight
  const stroke = icon.props.strokeWidth
  return {
    left: (box.minX - viewX) * scaleX - stroke / 2,
    right: (box.maxX - viewX) * scaleX + stroke / 2,
    top: (box.minY - viewY) * scaleY - stroke / 2,
    bottom: (box.maxY - viewY) * scaleY + stroke / 2,
    width: (box.maxX - box.minX) * scaleX + stroke,
    height: (box.maxY - box.minY) * scaleY + stroke,
    centerX: (box.minX - viewX) * scaleX + (box.maxX - box.minX) * scaleX / 2,
    centerY: (box.minY - viewY) * scaleY + (box.maxY - box.minY) * scaleY / 2,
  }
}

function toolState(overrides = {}) {
  return {
    t: translate,
    pinned: false,
    onOpenInBrowser() {},
    onSettings() {},
    onTogglePinned() {},
    ...overrides,
  }
}

function cardProps(overrides = {}) {
  return {
    t: translate,
    data: sampleData,
    error: null,
    loading: false,
    refreshing: false,
    position: { left: 10, bottom: 94, width: 244 },
    pinned: true,
    onSettings() {},
    onOpenInBrowser() {},
    onTogglePinned() {},
    ...overrides,
  }
}

test('client registers the locale dictionary and sidebar footer slot with shared React modules', () => {
  assert.deepEqual([...plugin.inject], ['slots', 'locale'])
  assert.equal(source.includes('@deepseek-ai/dsh-client-ui-primitives'), false)
  assert.equal(source.includes('sidebarRight'), false)
  assert.match(source, /require\('react'\)/)
  assert.match(source, /require\('react-dom'\)/)

  const effects = []
  let injectedSlot = null
  let registration = null
  let component = null
  const ctx = {
    effect(fn, label) {
      effects.push({ cleanup: fn(), label })
      return fn
    },
    locale: {
      register(namespace, dictionaries) {
        effects.push({ namespace, dictionaries })
        return () => {}
      },
    },
    slots: {
      inject(name, callback) {
        injectedSlot = name
        callback()
      },
      register(options, value) {
        registration = options
        component = value
        return () => {}
      },
    },
  }
  plugin.apply(ctx)
  assert.equal(injectedSlot, 'sidebar.footer.action')
  assert.equal(registration.id, 'qwen-usage')
  assert.equal(registration.order, 10)
  assert.equal(registration.locale, 'qwenUsage')
  assert.equal(typeof component, 'function')
  assert.equal(effects[0].namespace, 'qwenUsage')
  assert.deepEqual(Object.keys(effects[0].dictionaries), ['zh', 'en'])
})

test('Chinese and English dictionaries stay in sync and only keep live action labels', () => {
  const { zh, en, ERROR_CODES } = internals
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const key of ['title', 'pinDetails', 'unpinDetails']) {
    assert.equal(key in zh, false, `zh.${key}`)
    assert.equal(key in en, false, `en.${key}`)
  }
  for (const code of ERROR_CODES) {
    assert.ok(zh[`error.${code}.title`], `zh error.${code}.title`)
    assert.ok(zh[`error.${code}.guide`], `zh error.${code}.guide`)
    assert.ok(en[`error.${code}.title`], `en error.${code}.title`)
    assert.ok(en[`error.${code}.guide`], `en error.${code}.guide`)
  }
  assert.equal(zh.actions, '额度操作')
  assert.equal(zh.openInBrowser, '在系统默认浏览器中打开千问')
  assert.equal(zh.openSettings, '打开千问额度设置')
  assert.equal(zh.pinToggle, '固定额度详情')
  assert.equal(en.actions, 'Allowance actions')
  assert.equal(en.openInBrowser, 'Open Qianwen in the system default browser')
  assert.equal(en.openSettings, 'Open Qianwen allowance settings')
  assert.equal(en.pinToggle, 'Pin allowance details')
})

test('settings dialog uses the concise title and shows privacy copy only as the saved credential placeholder', () => {
  const { zh, en } = internals
  const zhPrivacy = '凭证只保存在本机 DSH 凭证存储中，不会写入源码、日志或浏览器存储。'
  const enPrivacy = 'The credential stays in the local DSH credential store. It is never written to source, logs, or browser storage.'

  assert.equal(zh.settingsTitle, '设置')
  assert.equal(en.settingsTitle, 'Settings')
  assert.equal(zh.cookieSavedPlaceholder, zhPrivacy)
  assert.equal(en.cookieSavedPlaceholder, enPrivacy)
  for (const [name, dictionary] of [['zh', zh], ['en', en]]) {
    assert.equal('settingsIntro' in dictionary, false, `${name}.settingsIntro`)
  }
  assert.equal(zh.cookiePlaceholder, '粘贴请求标头 Cookie 的完整值')
  assert.equal(en.cookiePlaceholder, 'Paste the full Cookie request-header value')
  assert.doesNotMatch(source, /已保存凭证；留空表示保持不变|Credential saved; leave blank to keep it/)
  assert.doesNotMatch(source, /qwu-dialog-intro|settingsIntro/)

  const dialogSource = source.match(/function SettingsDialog[\s\S]*?function QwenUsageBar/)?.[0]
  assert.ok(dialogSource)
  assert.match(dialogSource, /h\('div', \{ className: 'qwu-dialog-head' \},\s*h\('h2', \{ id: titleId, className: 'qwu-dialog-title' \}, t\('settingsTitle'\)\),/)
  assert.match(dialogSource, /placeholder: configured \? t\('cookieSavedPlaceholder'\) : t\('cookiePlaceholder'\)/)
})

test('amount formatting preserves precision and rejects missing readings', () => {
  assert.equal(internals.formatAmountText({ remaining: 18918.49, total: 20000 }), '18,918.49 / 20,000')
  assert.equal(internals.formatAmountText({ remaining: 18918.489, total: 20000 }), '18,918.49 / 20,000')
  assert.equal(internals.formatAmountText({ remaining: 19750, total: 20000 }), '19,750 / 20,000')
  assert.equal(internals.formatAmountText({ remaining: 0, total: 0 }), '0 / 0')
  assert.equal(internals.formatPercent(18918.49 / 20000), '94.6%')
  assert.equal(internals.formatPercentValue(0.924), '92.4')
  assert.equal(internals.formatPercentValue(1), '100.0')
  assert.equal(internals.formatPercentValue(Number.NaN), '0.0')
  for (const missing of [
    null,
    undefined,
    {},
    { remaining: 18918.49 },
    { total: 20000 },
    { remaining: null, total: 20000 },
    { remaining: '18918.49', total: 20000 },
    { remaining: Number.NaN, total: 20000 },
    { remaining: 18918.49, total: Number.POSITIVE_INFINITY },
  ]) {
    assert.equal(internals.formatAmountText(missing), null)
  }
})

test('external browser action hands only the fixed Qianwen URL to the desktop opener', () => {
  const calls = []
  const handled = internals.openQianwenInBrowser((...args) => {
    calls.push(args)
    return null
  })
  assert.equal(handled, true)
  assert.deepEqual(calls, [[
    'https://platform.qianwenai.com/home/analytics/token-plan/individual?region=cn-beijing',
    '_blank',
    'noopener,noreferrer',
  ]])
  assert.equal(internals.TARGET_URL, calls[0][0])
  assert.equal(internals.openQianwenInBrowser(() => { throw new Error('blocked') }), false)
  assert.equal(internals.openQianwenInBrowser(null), false)
})

test('top tools keep accessible names and callbacks but expose no native hover title', () => {
  const calls = []
  const tree = internals.TipTools(toolState({
    onOpenInBrowser: () => calls.push('open'),
    onSettings: () => calls.push('settings'),
    onTogglePinned: () => calls.push('pin'),
  }))
  assert.equal(tree.type, 'div')
  assert.equal(tree.props.className, 'qwu-tip-tools')
  assert.equal(tree.props.role, 'group')
  assert.equal(tree.props['aria-label'], '[actions]')
  assert.deepEqual(tree.children.map(node => node.type), ['button', 'button', 'button'])
  assert.deepEqual(tree.children.map(node => node.props.className), ['qwu-tool-btn', 'qwu-tool-btn', 'qwu-tool-btn'])
  assert.deepEqual(tree.children.map(node => node.props['aria-label']), ['[openInBrowser]', '[openSettings]', '[pinToggle]'])
  assert.equal(tree.children.every(node => node.props.type === 'button'), true)
  assert.equal(tree.children.every(node => !('title' in node.props)), true)
  assert.equal(containsNativeTitle(tree), false)
  assert.equal(tree.children[2].props['aria-pressed'], false)
  tree.children[0].props.onClick()
  tree.children[1].props.onClick()
  tree.children[2].props.onClick()
  assert.deepEqual(calls, ['open', 'settings', 'pin'])

  const pinnedTree = internals.TipTools(toolState({ pinned: true }))
  assert.equal(pinnedTree.children[2].props['aria-pressed'], true)
  assert.equal(pinnedTree.children[2].props['aria-label'], '[pinToggle]')
  assert.equal('title' in pinnedTree.children[2].props, false)
  assert.equal(pinnedTree.children[2].children[0].props.pinned, true)

  const tipToolsSource = source.match(/function TipTools[\s\S]*?function TooltipCard/)?.[0]
  assert.ok(tipToolsSource)
  assert.doesNotMatch(tipToolsSource, /\btitle\s*:/)
  for (const icon of [
    internals.ExternalBrowserIcon(),
    internals.SettingsIcon(),
    internals.PinIcon({ pinned: false }),
    internals.PinIcon({ pinned: true }),
  ]) {
    assert.equal(containsNativeTitle(icon), false)
  }
})

test('keyboard focus and Escape helpers keep dialog focus inside and restore the bar trigger', () => {
  assert.equal(internals.isKeyboardFocus({ matches: query => query === ':focus-visible' }), true)
  assert.equal(internals.isKeyboardFocus({ matches: () => false }), false)
  assert.equal(internals.isKeyboardFocus(null), false)
  for (const key of ['Enter', ' ', 'Spacebar']) assert.equal(internals.isActivationKey(key), true, key)
  for (const key of ['Escape', 'Tab', 'a']) assert.equal(internals.isActivationKey(key), false, key)

  const bar = { id: 'bar' }
  const panelButton = { id: 'panel-button' }
  const outside = { id: 'outside' }
  const root = { contains: element => element === bar }
  const panel = { contains: element => element === panelButton }
  assert.equal(internals.barFocusTargetAfterEscape(panelButton, bar, root, panel), bar)
  assert.equal(internals.barFocusTargetAfterEscape(bar, bar, root, panel), null)
  assert.equal(internals.barFocusTargetAfterEscape(outside, bar, root, panel), null)
  assert.equal(internals.barFocusTargetAfterEscape(panelButton, null, root, panel), null)
})

test('all three icons share the native 16px canvas, 1px stroke, and matching visible extents', () => {
  const external = internals.ExternalBrowserIcon()
  const settings = internals.SettingsIcon()
  const pinOutline = internals.PinIcon({ pinned: false })
  const pinFilled = internals.PinIcon({ pinned: true })
  for (const icon of [external, settings, pinOutline, pinFilled]) {
    assert.equal(icon.type, 'svg')
    assert.equal(icon.props.width, 16)
    assert.equal(icon.props.height, 16)
    assert.equal(icon.props.fill, 'none')
    assert.equal(icon.props.stroke, 'currentColor')
    assert.equal(icon.props.strokeWidth, 1)
    assert.equal(icon.props['aria-hidden'], 'true')
    assert.equal(icon.children.every(child => child.type === 'path'), true)
  }
  assert.equal(external.props.viewBox, '0 0 16 16')
  assert.equal(external.props.strokeLinecap, 'round')
  assert.equal(external.props.strokeLinejoin, 'round')
  assert.equal(external.children.length, 3)
  assert.equal(pinOutline.props.viewBox, '0 0 16 16')
  assert.equal(pinOutline.children.length, 2)
  assert.equal(pinOutline.children[0].props.fill, 'none')
  assert.equal(pinFilled.children[0].props.fill, 'currentColor')

  const bounds = {
    external: iconVisibleBounds(external),
    settings: iconVisibleBounds(settings),
    pin: iconVisibleBounds(pinOutline),
  }
  assert.ok(Math.abs(bounds.settings.width - 13.96) <= 0.05)
  assert.ok(Math.abs(bounds.settings.height - 14.03) <= 0.05)
  for (const [name, box] of Object.entries(bounds)) {
    assert.ok(Math.abs(box.width - 14) <= 0.05, `${name} width`)
    assert.ok(Math.abs(box.height - 14) <= 0.05, `${name} height`)
    assert.ok(Math.abs(box.centerX - 8) <= 0.05, `${name} centerX`)
    assert.ok(Math.abs(box.centerY - 8) <= 0.05, `${name} centerY`)
    assert.ok(box.left >= 0.95 && box.right <= 15.05 && box.top >= 0.95 && box.bottom <= 15.05, `${name} inside canvas`)
  }
})

test('settings icon reproduces the installed DSH native gear geometry', () => {
  const gear = internals.SettingsIcon()
  assert.equal(gear.props.viewBox, '.5 .5 15 15')
  assert.equal(gear.children.length, 2)
  assert.equal(gear.children.every(child => child.props.stroke === 'currentColor'), true)
  assert.equal(gear.children.every(child => child.props.vectorEffect === 'non-scaling-stroke'), true)
  assert.equal(gear.children[1].props.strokeMiterlimit, 10)
  const normalized = value => value.replace(/\s+/g, ' ').trim()
  const digest = value => createHash('sha256').update(normalized(value)).digest('hex')
  assert.equal(digest(gear.children[0].props.d), 'a7d9cfaa8efb6a64e1b5fc56172e99dd1931eef80cd32edf77031cb0b30ccfbc')
  assert.equal(digest(gear.children[1].props.d), '088925379e08eb248f322fd748b61adf24058419f0eb5fced135c2bca3d8ea9f')
})

test('details card keeps only reset and update times in the metrics block', () => {
  const tree = internals.Metrics({ t: translate, data: sampleData })
  assert.equal(tree.type, 'dl')
  const rows = tree.children.map(child => ({ type: child.type, text: child.children.join('') }))
  assert.deepEqual(rows.map(row => row.type), ['dt', 'dd', 'dt', 'dd'])
  assert.deepEqual(rows.map(row => row.text), [
    '[resetTime]',
    '2027-01-26 00:00:00',
    '[updatedAt]',
    '2026-12-27 19:53:49',
  ])
})

test('details card exposes three icon-only tools and no legacy controls in every state', () => {
  const calls = []
  const handlers = {
    onOpenInBrowser: () => calls.push('open'),
    onSettings: () => calls.push('settings'),
    onTogglePinned: () => calls.push('pin'),
  }
  const base = cardProps(handlers)
  const errorCodes = [...internals.ERROR_CODES]
  const states = [
    ['normal', base],
    ['loading', { ...base, data: null, loading: true }],
    ['loading refreshing', { ...base, data: null, loading: true, refreshing: true }],
    ...errorCodes.map(code => [`error ${code}`, { ...base, data: null, error: { code } }]),
    ...['NETWORK', 'AUTH_EXPIRED', 'NOT_CONFIGURED'].map(code => [`stale ${code}`, { ...base, error: { code } }]),
  ]
  const legacyClasses = ['qwu-tip-footer', 'qwu-tip-actions', 'qwu-link-btn', 'qwu-hint']
  const legacyLabels = ['refresh', 'settings', 'openQianwen']
  for (const [name, props] of states) {
    const tree = internals.TooltipCard(props)
    assert.equal(tree.type, 'div', name)
    assert.equal(tree.props.className, 'qwu-tip', name)
    assert.equal(tree.props.role, 'dialog', name)
    assert.equal(tree.props['aria-label'], '[details]', name)
    assert.equal(tree.children.length, 1, name)
    const contentLayer = tree.children[0]
    assert.equal(contentLayer.type, 'div', name)
    assert.equal(contentLayer.props?.className, 'qwu-tip-content', name)

    const bar = findElement(contentLayer, node => node.props?.className === 'qwu-tip-bar')
    assert.ok(bar, name)
    const tools = bar.children.at(-1)
    assert.equal(tools?.type, internals.TipTools, name)
    assert.equal(tools.props.pinned, props.pinned, name)
    assert.equal(tools.props.onOpenInBrowser, props.onOpenInBrowser, name)
    assert.equal(tools.props.onSettings, props.onSettings, name)
    assert.equal(tools.props.onTogglePinned, props.onTogglePinned, name)
    const renderedTools = internals.TipTools(tools.props)
    assert.equal(renderedTools.children.length, 3, name)
    assert.deepEqual(renderedTools.children.map(node => node.props['aria-label']), ['[openInBrowser]', '[openSettings]', '[pinToggle]'], name)
    assert.equal(renderedTools.children.every(node => !('title' in node.props)), true, name)

    for (const className of legacyClasses) {
      assert.equal(hasClass(tree, className), false, `${name}: ${className}`)
    }
    assert.equal(containsElement(tree, node => node.type === 'a'), false, name)
    const focusables = collectFocusables(tree).filter(item => item.tag !== 'amount-trigger')
    assert.deepEqual(focusables.map(item => item.label), ['[openInBrowser]', '[openSettings]', '[pinToggle]'], name)
    assert.deepEqual(collectText(tree).filter(text => legacyLabels.includes(text)), [], name)

    const amountTrigger = containsElement(tree, node => node.type === internals.QuotaAmountTooltip)
    assert.equal(amountTrigger, props.data !== null, name)
    assert.equal(containsElement(contentLayer, node => node.type === internals.Metrics), props.data !== null, name)
    const guide = findElement(tree, node => node.props?.className === 'qwu-tip-guide')
    if (name === 'normal' || name === 'loading') assert.equal(guide, null, name)
    else assert.ok(guide, name)
    if (name.startsWith('stale ')) {
      assert.ok(findElement(tree, node => node.props?.className === 'qwu-tip-head qwu-tip-head--stale'), name)
      assert.match(JSON.stringify(tree), /staleNote/, name)
    }
  }
  const tree = internals.TooltipCard(base)
  const bar = findElement(tree, node => node.props?.className === 'qwu-tip-bar')
  assert.equal(bar.children[0].props.className, 'qwu-tip-head')
  assert.equal(bar.children[1].type, internals.TipTools)
})

test('details card forwards panel ref and hover/focus handlers so pointer and keyboard traversal stay open', () => {
  const panelRef = { current: null }
  const onMouseEnter = () => {}
  const onMouseLeave = () => {}
  const onFocus = () => {}
  const onBlur = () => {}
  const onKeyDown = () => {}
  const tree = internals.TooltipCard(cardProps({
    panelRef, onMouseEnter, onMouseLeave, onFocus, onBlur, onKeyDown,
  }))
  assert.equal(tree.props.ref, panelRef)
  assert.equal(tree.props.onMouseEnter, onMouseEnter)
  assert.equal(tree.props.onMouseLeave, onMouseLeave)
  assert.equal(tree.props.onFocus, onFocus)
  assert.equal(tree.props.onBlur, onBlur)
  assert.equal(tree.props.onKeyDown, onKeyDown)
  assert.equal(tree.props['data-qwu-tip'], '')

  const barSource = source.match(/function QwenUsageBar[\s\S]*?const STYLES =/)?.[0]
  assert.ok(barSource)
  assert.match(barSource, /panelRef,/)
  assert.match(barSource, /onMouseEnter: enterHover,/)
  assert.match(barSource, /onMouseLeave: leaveHover,/)
  assert.match(barSource, /onFocus: handlePanelFocus,/)
  assert.match(barSource, /onBlur: handleBlur,/)
  assert.match(barSource, /onKeyDown: handlePanelKeyDown,/)
})

test('details panel placement follows the live avatar frame width', () => {
  const viewportHeight = 1050
  const avatarFrames = [
    { name: 'narrow', left: 10, right: 254, width: 244, top: 966, bottom: 986 },
    { name: 'wide', left: 10, right: 410, width: 400, top: 966, bottom: 986 },
    { name: 'fractional drag', left: 10.5, right: 327.75, width: 317.25, top: 966, bottom: 986 },
  ]
  assert.equal('PANEL_WIDTH' in internals, false)
  assert.equal('PANEL_MARGIN' in internals, false)
  for (const frame of avatarFrames) {
    const placed = internals.placeQuotaCard({ anchor: frame, viewportHeight })
    assert.equal(placed.left, frame.left, frame.name)
    assert.equal(placed.width, frame.width, frame.name)
    assert.equal(placed.left + placed.width / 2, frame.left + frame.width / 2, frame.name)
    assert.equal(placed.bottom, viewportHeight - frame.top + internals.PANEL_GAP, frame.name)
    const tree = internals.TooltipCard(cardProps({ position: placed }))
    assert.equal(tree.props.style.left, `${frame.left}px`, frame.name)
    assert.equal(tree.props.style.bottom, `${placed.bottom}px`, frame.name)
    assert.equal(tree.props.style.width, `${frame.width}px`, frame.name)
  }
  const detailsSource = source.match(/function useDetailsPanel[\s\S]*?function useWrapAncestor/)?.[0]
  assert.ok(detailsSource)
  assert.match(detailsSource, /new ResizeObserver\(update\)/)
  assert.match(detailsSource, /observer\.observe\(frame\)/)
  assert.match(detailsSource, /observer\.observe\(root\)/)
  assert.match(detailsSource, /placeQuotaCard\(\{/)
  assert.doesNotMatch(detailsSource, /PANEL_WIDTH|PANEL_MARGIN/)
})

test('percentage tooltip prefers the right side and flips or clamps around viewport edges', () => {
  const anchor = { left: 78, right: 124, top: 780, bottom: 804 }
  const placed = internals.placeQuotaTooltip({
    anchor, width: 130, height: 26, viewportWidth: 1920, viewportHeight: 1050, side: 'right', gap: 8,
  })
  assert.deepEqual({ ...placed }, {
    left: 134, top: 779, side: 'right', width: 130, height: 26, overflow: false,
  })
  const moved = internals.placeQuotaTooltip({
    anchor: { ...anchor, top: 500, bottom: 524 },
    width: 130, height: 26, viewportWidth: 1920, viewportHeight: 1050, side: 'right', gap: 8,
  })
  assert.equal(moved.left, 134)
  assert.equal(moved.top, 499)
  assert.equal(moved.side, 'right')

  const rightEdge = internals.placeQuotaTooltip({
    anchor: { left: 190, right: 230, top: 30, bottom: 56 },
    width: 100, height: 26, viewportWidth: 240, viewportHeight: 300, side: 'right', gap: 8,
  })
  assert.equal(rightEdge.side, 'left')
  assert.equal(rightEdge.left, 80)
  assert.equal(rightEdge.overflow, false)

  const leftEdge = internals.placeQuotaTooltip({
    anchor: { left: 20, right: 60, top: 50, bottom: 74 },
    width: 160, height: 26, viewportWidth: 200, viewportHeight: 200, side: 'right', gap: 8,
  })
  assert.equal(leftEdge.side, 'bottom')
  assert.equal(leftEdge.left, 12)
  assert.equal(leftEdge.top, 82)
  assert.equal(leftEdge.overflow, false)

  const tiny = internals.placeQuotaTooltip({
    anchor: { left: 40, right: 60, top: 28, bottom: 40 },
    width: 120, height: 40, viewportWidth: 100, viewportHeight: 60, side: 'right', gap: 8,
  })
  assert.equal(tiny.overflow, true)
  assert.equal(tiny.width, 76)
  assert.equal(tiny.height, 36)
  assert.ok(tiny.left >= 12 && tiny.left + tiny.width <= 88)
  assert.ok(tiny.top >= 12 && tiny.top + tiny.height <= 48)
})

test('amount tooltip stays inside the card and avoids covering the top tools', () => {
  const panel = { left: 10, right: 254, top: 700, bottom: 850 }
  const anchor = { left: 50, right: 112, top: 720, bottom: 749 }
  const inside = { left: 122, top: 721, side: 'right', width: 120, height: 26, overflow: false }
  assert.equal(internals.containQuotaTooltip(inside, anchor, panel), inside)
  const nearlyOutside = { ...inside, left: 130 }
  const contained = internals.containQuotaTooltip(nearlyOutside, anchor, panel)
  assert.notEqual(contained, nearlyOutside)
  assert.equal(contained.left, 128)
  assert.equal(contained.left + contained.width, 248)
  assert.ok(contained.left - anchor.right >= 4)
  const tooTight = { ...inside, left: 132, width: 130 }
  assert.equal(internals.containQuotaTooltip(tooTight, { ...anchor, right: 140 }, panel), tooTight)
  assert.equal(internals.containQuotaTooltip({ ...nearlyOutside, side: 'left' }, anchor, panel).side, 'left')
  assert.equal(internals.containQuotaTooltip(inside, anchor, null), inside)

  const headerPanel = { left: 10, right: 254, top: 821, bottom: 955 }
  const headerAnchor = { left: 54, right: 114, top: 833, bottom: 862 }
  const tools = { left: 166, right: 242, top: 833, bottom: 858 }
  const placed = internals.placeQuotaAmountTooltip({
    anchor: headerAnchor, width: 119, height: 26, viewportWidth: 1920, viewportHeight: 1050, panel: headerPanel, tools,
  })
  assert.equal(placed.side, 'bottom')
  assert.equal(placed.left, 24.5)
  assert.equal(placed.top, 868)
  assert.equal(placed.overflow, false)
  const box = { left: placed.left, right: placed.left + placed.width, top: placed.top, bottom: placed.top + placed.height }
  assert.equal(box.left < tools.right + 4 && box.right > tools.left - 4
    && box.top < tools.bottom + 4 && box.bottom > tools.top - 4, false)

  const widePanel = { left: 10, right: 410, top: 821, bottom: 955 }
  const wideTools = { left: 322, right: 398, top: 833, bottom: 858 }
  const beside = internals.placeQuotaAmountTooltip({
    anchor: headerAnchor, width: 119, height: 26, viewportWidth: 1920, viewportHeight: 1050, panel: widePanel, tools: wideTools,
  })
  assert.equal(beside.side, 'right')
  assert.equal(beside.left, 124)
  assert.equal(beside.top, 834.5)
})

test('tooltip CSS uses native dark tokens above the card and supports reduced motion', () => {
  const css = internals.STYLES
  const amountBlock = css.match(/\.qwu-amount-tip\s*\{([^}]*)\}/)?.[1]
  const cardBlock = css.match(/\.qwu-tip\s*\{([^}]*)\}/)?.[1]
  assert.ok(amountBlock && cardBlock)
  const amountZ = Number(amountBlock.match(/z-index:\s*(\d+)/)?.[1])
  const cardZ = Number(cardBlock.match(/z-index:\s*(\d+)/)?.[1])
  assert.ok(amountZ > cardZ)
  assert.equal(amountZ, 1100)
  assert.equal(cardZ, 80)
  assert.match(amountBlock, /position:\s*fixed/)
  assert.match(amountBlock, /pointer-events:\s*none/)
  assert.match(amountBlock, /background:\s*var\(--dsw-alias-tooltip-bg, #2c2c2e\)/)
  assert.match(amountBlock, /color:\s*var\(--dsw-alias-tooltip-label, #ffffff\)/)
  assert.match(amountBlock, /border-radius:\s*var\(--dsw-radius-sm, 8px\)/)
  assert.match(amountBlock, /padding:\s*3px 7px/)
  assert.match(amountBlock, /font-size:\s*13px/)
  assert.match(amountBlock, /line-height:\s*20px/)
  assert.match(amountBlock, /border:\s*0/)
  assert.match(amountBlock, /box-shadow:\s*0 4px 14px/)
  assert.match(amountBlock, /animation:\s*qwu-amount-tip-in 150ms var\(--ds-ease-in-out/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.qwu-amount-tip[^\n]*animation:\s*none/)
})

test('details card CSS stays fluid, shadowless, compact, and readable', () => {
  const css = internals.STYLES
  const block = selector => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1]
  const card = block('.qwu-tip')
  const bar = block('.qwu-tip-bar')
  const head = block('.qwu-tip-head')
  const percent = block('.qwu-tip-percent')
  const sign = block('.qwu-tip-percent-sign')
  const caption = block('.qwu-tip-caption')
  const metrics = block('.qwu-metrics')
  const labels = block('.qwu-metrics dt')
  const values = block('.qwu-metrics dd')
  const guide = block('.qwu-tip-guide')
  const staleHead = block('.qwu-tip-head--stale')
  const stale = block('.qwu-stale')
  assert.ok(card && bar && head && percent && sign && caption && metrics && labels && values && guide && staleHead && stale)
  assert.match(card, /min-width:\s*0/)
  assert.match(card, /padding:\s*9px 11px 9px/)
  assert.match(card, /border-radius:\s*var\(--dsw-radius-lg(?:,\s*16px)?\)/)
  assert.doesNotMatch(card, /border-radius:\s*12px/)
  assert.doesNotMatch(card, /border-(?:top|bottom)-(?:left|right)-radius/)
  assert.doesNotMatch(card, /corner-shape/)
  assert.match(card, /overflow-wrap:\s*anywhere/)
  assert.doesNotMatch(card, /(?:^|;)\s*width\s*:/)
  assert.doesNotMatch(card, /max-width\s*:/)
  assert.doesNotMatch(card, /min-width:\s*\d+(?:\.\d+)?px/)
  assert.doesNotMatch(card, /(?:^|;)\s*(?:min-|max-)?height\s*:/)
  assert.doesNotMatch(card, /transform\s*:/)
  assert.doesNotMatch(card, /overflow(?:-[xy])?\s*:\s*hidden/)
  assert.deepEqual([...card.matchAll(/box-shadow:\s*([^;]+);/g)].map(match => match[1].trim()), ['none'])
  assert.match(bar, /display:\s*flex/)
  assert.match(bar, /gap:\s*6px/)
  assert.match(head, /align-items:\s*baseline/)
  assert.match(head, /flex-wrap:\s*wrap/)
  assert.match(head, /gap:\s*2px 6px/)
  assert.match(percent, /font-size:\s*24px/)
  assert.match(percent, /font-weight:\s*500/)
  assert.match(percent, /line-height:\s*1\.2/)
  assert.match(percent, /font-variant-numeric:\s*tabular-nums/)
  assert.match(percent, /color:\s*var\(--dsw-alias-label-primary, #1f2937\)/)
  assert.match(sign, /font-size:\s*12px/)
  assert.match(sign, /color:\s*var\(--dsw-alias-label-secondary, #6b7280\)/)
  assert.match(caption, /font-size:\s*12px/)
  assert.match(caption, /font-weight:\s*500/)
  assert.match(metrics, /align-items:\s*baseline/)
  assert.match(metrics, /gap:\s*5px 10px/)
  assert.match(metrics, /margin:\s*7px 0 0/)
  assert.match(labels, /font-size:\s*12px/)
  assert.match(labels, /font-weight:\s*400/)
  assert.match(labels, /white-space:\s*nowrap/)
  assert.match(values, /min-width:\s*0/)
  assert.match(values, /font-size:\s*12px/)
  assert.match(values, /font-weight:\s*500/)
  assert.match(values, /font-variant-numeric:\s*tabular-nums/)
  assert.match(values, /text-align:\s*right/)
  assert.match(values, /white-space:\s*normal/)
  assert.match(values, /overflow-wrap:\s*anywhere/)
  assert.match(guide, /margin-top:\s*2px/)
  assert.match(staleHead, /margin-top:\s*6px/)
  assert.match(stale, /margin-top:\s*5px/)
  for (const legacy of ['qwu-tip-footer', 'qwu-tip-actions', 'qwu-link-btn', 'qwu-hint', 'qwu-feedback--success']) {
    assert.equal(css.includes(legacy), false, legacy)
  }
})

test('details card centers one content layer on both axes without fixed height', () => {
  const css = internals.STYLES
  const block = selector => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1]
  const card = block('.qwu-tip')
  const content = block('.qwu-tip-content')
  assert.ok(card && content)
  assert.match(card, /display:\s*flex/)
  assert.match(card, /flex-direction:\s*column/)
  assert.match(card, /align-items:\s*center/)
  assert.match(card, /justify-content:\s*center/)
  assert.match(content, /width:\s*100%/)
  assert.match(content, /min-width:\s*0/)
  assert.doesNotMatch(card, /(?:^|;)\s*(?:min-|max-)?height\s*:/)
  assert.doesNotMatch(content, /(?:^|;)\s*(?:min-|max-)?height\s*:/)

  const padding = card.match(/padding:\s*(\d+)px\s+(\d+)px\s+(\d+)px/)
  assert.ok(padding)
  const [, top, side, bottom] = padding.map(Number)
  const border = Number(card.match(/border:\s*([\d.]+)px/)?.[1])
  assert.equal(top, bottom)
  assert.equal(border, 1)
  const cardWidth = 244
  const contentWidth = cardWidth - 2 * border - 2 * side
  const leftGap = border + side
  const rightGap = cardWidth - leftGap - contentWidth
  assert.equal(leftGap, rightGap)
  assert.equal(leftGap + contentWidth / 2, cardWidth / 2)
  const contentHeight = 63
  const cardHeight = 2 * border + top + bottom + contentHeight
  const topGap = border + top
  const bottomGap = cardHeight - topGap - contentHeight
  assert.equal(topGap, bottomGap)
  assert.equal(topGap + contentHeight / 2, cardHeight / 2)
})

test('top tools CSS keeps compact themed 24px controls with focus and pinned feedback', () => {
  const css = internals.STYLES
  const block = selector => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1]
  const tools = block('.qwu-tip-tools')
  const button = block('.qwu-tool-btn')
  const hover = css.match(/\.qwu-tool-btn:hover:not\(:disabled\)\s*\{([^}]*)\}/)?.[1]
  const active = css.match(/\.qwu-tool-btn:active:not\(:disabled\)\s*\{([^}]*)\}/)?.[1]
  const pinned = css.match(/\.qwu-tool-btn\[aria-pressed='true'\]\s*\{([^}]*)\}/)?.[1]
  const pinnedActive = css.match(/\.qwu-tool-btn\[aria-pressed='true'\]:active:not\(:disabled\)\s*\{([^}]*)\}/)?.[1]
  const focus = css.match(/\.qwu-tool-btn:focus-visible\s*\{([^}]*)\}/)?.[1]
  assert.ok(tools && button && hover && active && pinned && pinnedActive && focus)
  assert.match(tools, /display:\s*flex/)
  assert.match(tools, /flex:\s*none/)
  assert.match(tools, /gap:\s*2px/)
  assert.match(tools, /margin-inline-start:\s*auto/)
  assert.doesNotMatch(tools, /position:\s*(?:absolute|fixed)/)
  assert.match(button, /width:\s*24px/)
  assert.match(button, /height:\s*24px/)
  assert.match(button, /border:\s*0/)
  assert.match(button, /border-radius:\s*var\(--dsw-radius-xs, 4px\)/)
  assert.match(button, /background:\s*transparent/)
  assert.match(button, /color:\s*var\(--dsw-alias-label-tertiary, #81858c\)/)
  assert.match(hover, /var\(--dsw-alias-interactive-bg-hover/)
  assert.match(active, /var\(--dsw-alias-interactive-bg-active/)
  assert.match(pinned, /color-mix\(/)
  assert.match(pinned, /var\(--dsw-alias-state-business-primary, #4176e6\)/)
  assert.match(pinnedActive, /var\(--dsw-alias-state-business-primary, #4176e6\)/)
  assert.match(focus, /outline:\s*2px solid var\(--dsw-alias-state-business-primary, #4176e6\)/)
  assert.match(focus, /outline-offset:\s*-2px/)
  assert.match(css, /\.qwu-tool-btn > svg\s*\{[^}]*width:\s*16px[^}]*height:\s*16px/)
})

test('progress track uses 88% of the avatar frame width and stays centered with the details card', () => {
  const css = internals.STYLES
  const block = selector => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1]
  const root = block('.qwu-root')
  const frame = block('.qwu-frame')
  const hit = block('.qwu-hit')
  const track = block('.qwu-track')
  assert.ok(root && frame && hit && track)
  assert.match(root, /flex:\s*0 0 100%/)
  assert.match(root, /width:\s*100%/)
  assert.match(root, /margin:\s*0/)
  assert.match(root, /display:\s*flex/)
  assert.match(root, /justify-content:\s*center/)
  assert.match(root, /pointer-events:\s*none/)
  assert.doesNotMatch(root, /max-width\s*:/)
  const padding = root.match(/padding:\s*(\d+)px\s+(\d+)px\s+(\d+)px/)
  assert.ok(padding)
  assert.deepEqual(padding.slice(1).map(Number), [4, 2, 6])
  assert.match(frame, /flex:\s*1 1 100%/)
  assert.match(frame, /width:\s*100%/)
  assert.match(frame, /display:\s*flex/)
  assert.match(frame, /justify-content:\s*center/)
  assert.match(frame, /position:\s*relative/)
  assert.match(frame, /top:\s*8px/)
  const percent = Number(hit.match(/width:\s*([\d.]+)%/)?.[1])
  assert.equal(percent, 88)
  assert.match(hit, /height:\s*20px/)
  assert.match(hit, /pointer-events:\s*auto/)
  assert.match(track, /height:\s*4px/)
  for (const part of [root, frame, hit, track]) {
    assert.doesNotMatch(part, /max-width\s*:/)
    assert.doesNotMatch(part, /(?:^|;)\s*(?:min-|max-)?width:\s*\d+(?:\.\d+)?px/)
  }
  const inset = Number(padding[2])
  for (const avatar of [
    { left: 10, right: 254, width: 244 },
    { left: 10, right: 410, width: 400 },
    { left: 10.5, right: 327.75, width: 317.25 },
  ]) {
    const rootBox = { left: avatar.left - inset, width: avatar.width + inset * 2 }
    const frameReference = { left: rootBox.left + inset, width: rootBox.width - inset * 2 }
    const trackWidth = frameReference.width * percent / 100
    const trackLeft = frameReference.left + (frameReference.width - trackWidth) / 2
    assert.ok(Math.abs(trackWidth - avatar.width * 0.88) < 1e-9)
    assert.ok(Math.abs(trackLeft + trackWidth / 2 - (avatar.left + avatar.right) / 2) < 1e-9)
    assert.ok(Math.abs(trackWidth - avatar.width * 0.8 * 1.1) < 1e-9)
    const placed = internals.placeQuotaCard({
      anchor: { ...frameReference, top: 0, bottom: 0 },
      viewportHeight: 1050,
    })
    assert.equal(placed.left, avatar.left)
    assert.equal(placed.width, avatar.width)
    assert.equal(placed.left + placed.width / 2, avatar.left + avatar.width / 2)
  }
})

test('progress track leaves equal gaps above the avatar frame and below the sidebar', () => {
  const css = internals.STYLES
  const block = selector => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1]
  const root = block('.qwu-root')
  const frame = block('.qwu-frame')
  const hit = block('.qwu-hit')
  const track = block('.qwu-track')
  assert.ok(root && frame && hit && track)
  const padding = root.match(/padding:\s*(\d+)px\s+(\d+)px\s+(\d+)px/)
  assert.ok(padding)
  const [, paddingTop, , paddingBottom] = padding.map(Number)
  const frameShift = Number(frame.match(/top:\s*([\d.]+)px/)?.[1])
  const hitHeight = Number(hit.match(/height:\s*([\d.]+)px/)?.[1])
  const trackHeight = Number(track.match(/height:\s*([\d.]+)px/)?.[1])
  assert.deepEqual([paddingTop, paddingBottom, frameShift, hitHeight, trackHeight], [4, 6, 8, 20, 4])

  // Installed DSH 0.4.0-rc.1 footer geometry: the sidebar has 6px bottom padding,
  // the launcher row has 4px block margins, and the account trigger is 44px high.
  const sidebarBottom = 1050
  const sidebarPaddingBottom = 6
  const launcherRowMargin = 4
  const launcherHeight = 44
  const launcherBottom = sidebarBottom - sidebarPaddingBottom - launcherRowMargin
  const launcherTop = launcherBottom - launcherHeight
  const footerActionsBottom = launcherTop - launcherRowMargin
  const rootHeight = paddingTop + hitHeight + paddingBottom
  const frameTop = footerActionsBottom - rootHeight + paddingTop + frameShift
  const trackTop = frameTop + (hitHeight - trackHeight) / 2
  const trackBottom = trackTop + trackHeight
  const topGap = launcherTop - trackBottom
  const bottomGap = sidebarBottom - launcherBottom

  assert.equal(topGap, 10)
  assert.equal(bottomGap, 10)
  assert.equal(topGap, bottomGap)
  assert.ok(topGap > 0 && trackBottom < launcherTop)
  assert.ok(frameTop + hitHeight <= launcherTop)
  assert.equal(frameTop + hitHeight, launcherTop - 2)

  const placed = internals.placeQuotaCard({
    anchor: { left: 10, right: 254, width: 244, top: frameTop, bottom: frameTop + hitHeight },
    viewportHeight: sidebarBottom,
  })
  assert.equal(sidebarBottom - placed.bottom, frameTop - internals.PANEL_GAP)
  assert.equal(trackTop - (sidebarBottom - placed.bottom), internals.PANEL_GAP + (hitHeight - trackHeight) / 2)
})

test('percentage tooltip is a body portal with independent hover/focus state', () => {
  const amountSource = source.match(/function QuotaAmountTooltip[\s\S]*?const GEAR_RING_PATH/)?.[0]
  assert.ok(amountSource)
  assert.match(amountSource, /ReactDOM\.createPortal\(h\('span'/)
  assert.match(amountSource, /document\.body\) : null/)
  assert.match(amountSource, /const panel = trigger\.closest\('\[data-qwu-tip\]'\)/)
  assert.match(amountSource, /panel\.querySelector\('\.qwu-tip-tools'\)/)
  assert.match(amountSource, /placeQuotaAmountTooltip\(\{/)
  assert.match(amountSource, /if \(panel !== null\) observer\.observe\(panel\)/)
  assert.match(amountSource, /onPointerEnter:\s*event => \{[\s\S]*?setHovered\(true\)/)
  assert.match(amountSource, /onPointerLeave:\s*\(\) => \{ setHovered\(false\) \}/)
  assert.match(amountSource, /const active = amount !== null && \(hovered \|\| focused\)/)
})

test('details panel wiring bridges the hover gap and only explicit actions can clear a pinned panel', () => {
  const panelSource = source.match(/function useDetailsPanel[\s\S]*?function useWrapAncestor/)?.[0]
  const barSource = source.match(/function QwenUsageBar[\s\S]*?const STYLES =/)?.[0]
  assert.ok(panelSource && barSource)
  assert.match(panelSource, /closeTimerRef\.current = window\.setTimeout/)
  assert.match(panelSource, /HOVER_CLOSE_DELAY_MS/)
  assert.match(panelSource, /useEffect\(\(\) => \(\) => cancelClose\(\), \[cancelClose\]\)/)
  assert.match(panelSource, /const open = wide && !blocked && \(hovered \|\| focused \|\| pinned\)/)
  const togglePinnedSource = panelSource.match(/const togglePinned = useCallback\(\(\) => \{[\s\S]*?\}, \[\]\)/)?.[0]
  assert.ok(togglePinnedSource)
  assert.match(togglePinnedSource, /setPinned\(value => !value\)/)
  assert.match(barSource, /rootRef\.current\?\.contains\(next\) \|\| panelRef\.current\?\.contains\(next\)/)
  assert.doesNotMatch(barSource, /document\.addEventListener\(\s*['"](?:pointerdown|mousedown|click|contextmenu|auxclick)['"]/)
  assert.doesNotMatch(barSource, /focusInside/)
  assert.match(barSource, /if \(!infoOpen\) return undefined/)
  assert.match(barSource, /barFocusTargetAfterEscape\(/)
  assert.match(barSource, /ignoreFocusRef\.current = true/)
  assert.match(barSource, /const handlePanelFocus = useCallback/)
  assert.match(barSource, /const handlePanelKeyDown = useCallback/)
  assert.match(barSource, /useUsageState\(wide\)/)
  assert.match(barSource, /useWrapAncestor\(rootRef, wide\)/)
})

test('settings dialog keeps keyboard focus trapped while saving disables every control', () => {
  const settingsSource = source.match(/function SettingsDialog[\s\S]*?function QwenUsageBar/)?.[0]
  assert.ok(settingsSource)
  assert.match(settingsSource, /tabIndex:\s*-1/)
  assert.match(settingsSource, /'aria-busy': busy/)
  assert.match(settingsSource, /if \(focusable\.length === 0\) \{\s*event\.preventDefault\(\)\s*dialog\.focus/)
  assert.match(settingsSource, /document\.activeElement === dialog \|\| !dialog\.contains\(document\.activeElement\)/)
  assert.match(settingsSource, /if \(busy\) dialogRef\.current\?\.focus/)
  assert.match(settingsSource, /event\.preventDefault\(\)\s*dialogRef\.current\?\.focus/)
  assert.match(internals.STYLES, /\.qwu-dialog:focus \{ outline: none; \}/)
})
