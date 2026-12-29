import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import 'tsx/cjs'

const load = createRequire(import.meta.url)
const { newLogDiagnostics, parseConsoleLog } = load('../scripts/RefreshSideStore/console-logs.ts')
const { countdown, DAY_MS, nextWidgetReload } = load('../scripts/RefreshSideStore/model.ts')
const { getSettings, lastWidgetError, readWidgetState, recordWidgetRead } = load('../scripts/RefreshSideStore/runtime.ts')
const id = 'com.kdt.livecontainer'
const timestamp = '2026-12-29T09:32:53.912'
const expiry = '2027-01-05 01:32:53 +0000'
const expiresAt = Date.parse('2027-01-05T01:32:53Z')

test('the dial uses elapsed milliseconds, not rounded days or the log read time', () => {
  const now = Date.parse('2026-12-29T10:42:00+08:00')
  const current = countdown(expiresAt, now, 7)
  assert.equal(current.text, '6.9')
  assert.equal(current.progress, (expiresAt - now) / DAY_MS / 7)
  assert.ok(countdown(expiresAt, now + 60_000, 7).progress < current.progress)
  assert.equal(countdown(expiresAt, expiresAt - 7 * DAY_MS, 7).text, '7.0')
  assert.equal(countdown(expiresAt, expiresAt - 7 * DAY_MS + 1, 7).text, '6.9')
  assert.equal(countdown(expiresAt, expiresAt - DAY_MS, 7).text, '1.0')
  assert.equal(countdown(expiresAt, expiresAt - DAY_MS + 1, 7).text, '<1')
  assert.equal(countdown(expiresAt, expiresAt, 7).progress, 0)
  assert.equal(countdown(expiresAt, expiresAt, 7).expired, true)
  assert.equal(countdown(undefined, now, 7).text, '—')
})

test('widget requests a reload at the earliest visible day change, expiry or log check', () => {
  const now = Date.parse('2026-12-29T10:42:00+08:00')
  const changing = { expiresAt: now + 2 * DAY_MS + 120_000 }
  const expiring = { expiresAt: now + 60_000 }
  assert.equal(nextWidgetReload([{ expiresAt }], now).getTime(), now + 30 * 60_000)
  assert.equal(nextWidgetReload([{ expiresAt }, changing], now).getTime(), now + 121_000)
  assert.equal(nextWidgetReload([changing, expiring], now).getTime(), expiring.expiresAt)
  assert.equal(nextWidgetReload([{ expiresAt: now }], now).getTime(), now + 30 * 60_000)
  assert.equal(nextWidgetReload([], now).getTime(), now + 30 * 60_000)
})

test('widget errors stay in settings for the selected folder and clear on recovery without repeated writes', t => {
  const store = new Map()
  const set = t.mock.fn((key, value) => Boolean(store.set(key, value)))
  const remove = t.mock.fn(key => store.delete(key))
  globalThis.Storage = { get: key => store.get(key) ?? null, set, remove }
  t.after(() => {
    delete globalThis.Storage
  })
  recordWidgetRead('logs')
  recordWidgetRead('logs', '日志目录暂不可用')
  recordWidgetRead('logs', '日志目录暂不可用')
  assert.equal(set.mock.callCount(), 1)
  assert.equal(lastWidgetError('logs'), '日志目录暂不可用')
  assert.equal(lastWidgetError('other'), null)
  recordWidgetRead('logs')
  recordWidgetRead('logs')
  assert.equal(lastWidgetError('logs'), null)
  assert.equal(remove.mock.callCount(), 1)
})
const debug = message => `${timestamp} [D]: ${message}\n`
const start = app => debug(`[AppManager] performOperation: Starting execution for app: ${app}`)
const profile = (app, date) => debug(`[FetchProvisioningProfiles] Main profile prepared successfully for ${app}, expiration: ${date}`)
function finish(app, operation = 'refresh', status = 'SUCCESS') {
  return (
    debug(`[AppManager] performOperation: Execution ${status} for app: ${app}`) +
    debug('Operation Summary:') +
    `===================================================
|                OPERATION ${status}                |
===================================================
| • Operation: ${operation}                            |
| • App ID: ${app}                 |
| • Status: ${status}                               |
===================================================
`
  )
}
const log = start(id) + profile(id, expiry) + finish(id)

test('uses the provisioned UTC expiry, only after a matching successful refresh', () => {
  const event = { id, at: Date.parse(timestamp), expiresAt }
  assert.deepEqual(parseConsoleLog(log), [event])
  assert.deepEqual(parseConsoleLog(log.replaceAll('\n', '\r\n')), [event])
  const pending = start(id) + profile(id, expiry)
  for (const input of [
    pending,
    pending + finish(id, 'refresh', 'FAILED'),
    pending + finish('com.kdt.LiveContainer2'),
    pending + start(id) + finish(id),
    log.replace('Status: SUCCESS', 'Status: FAILED'),
    log.replace('2027-01-05', '2027-02-30'),
    log.replace('Operation: refresh', 'Operation: backup'),
    debug('[PipelineRunner] Configured pipeline for 2 operation(s): isCellularRefreshGroup = true') + log
  ])
    assert.deepEqual(parseConsoleLog(input), [])
  assert.deepEqual(parseConsoleLog(pending + finish(id, 'deactivate')), [{ id, at: event.at }])
})

test('keeps interleaved App IDs separate', () => {
  const other = 'com.kdt.LiveContainer2'
  const both = start(id) + start(other) + profile(other, '2027-01-06 00:00:00 +0000') + profile(id, expiry) + finish(other) + finish(id)
  assert.deepEqual(
    parseConsoleLog(both).map(e => [e.id, e.expiresAt]),
    [
      [other, Date.UTC(2027, 0, 6)],
      [id, expiresAt]
    ]
  )
})

test('startup dates are not evidence of a new signing without a confirmed reinstall and database save', () => {
  const startup =
    debug('[DatabaseManager] reconcileSelfFromSelfBinary: Completed') + `  • name: 'LiveContainer'\n  • bundleID: '${id}'\n  • expirationDate: ${expiry}\n`
  const confirmed = debug(
    '[AppDelegate] reconcileSelfReinstallation: App reinstallation confirmed (BundlePath changed)! Applying staged updates to SideStore app in database.'
  )
  const saved = debug('[AppDelegate] reconcileSelfReinstallation: Database successfully updated and saved.')
  assert.deepEqual(parseConsoleLog(startup + saved), [])
  assert.deepEqual(parseConsoleLog(startup + confirmed), [])
  assert.deepEqual(parseConsoleLog(startup.replace(id, 'other.app') + confirmed + saved), [])
  assert.equal(parseConsoleLog(startup + confirmed + saved)[0].expiresAt, expiresAt)
})

test('only the selected log directory supplies results, including after an upgrade', async t => {
  const store = new Map()
  globalThis.Storage = {
    get: key => store.get(key),
    set: (key, value) => {
      store.set(key, value)
      return true
    }
  }
  store.set('settings-v1', { logBookmark: 'picked', useLogs: false, appSort: 'manual', appOrder: [id] })
  const settings = getSettings()
  assert.equal(settings.logBookmark, 'picked')
  assert.deepEqual(settings.appOrder, [id])
  let reads = 0
  const files = new Map([['/logs/console_20261229_092931_376.log', log]])
  globalThis.FileManager = {
    bookmarkedPath: name => (name === 'picked' ? '/logs' : null),
    readDirectory: async () => ['other.log', '../console.log', 'console-link.log', ...files.keys()],
    isLink: async () => false,
    stat: async path => ({ size: files.get(path).length, modificationDate: 1, type: 'file' }),
    readAsString: async path => {
      reads++
      return files.get(path)
    }
  }
  t.after(() => {
    delete globalThis.Storage
    delete globalThis.FileManager
  })
  store.set('snapshot-v1', { app: { name: 'Old', expiresAt: 1000 } })
  const empty = await readWidgetState({ ...settings, logBookmark: undefined })
  assert.equal(empty.snapshot, undefined)
  assert.match(empty.error, /ConsoleLogs/)
  const first = await readWidgetState(settings)
  assert.equal(first.snapshot.app.expiresAt, expiresAt)
  assert.equal(first.changed, true)
  assert.equal(first.snapshot.app.name, 'LiveContainer')
  assert.equal((await readWidgetState(settings)).changed, false)
  assert.equal(reads, 1)
  const diagnostics = newLogDiagnostics()
  assert.equal((await readWidgetState(settings, { diagnostics })).changed, false)
  assert.equal(reads, 2)
  assert.equal(diagnostics.unchanged, 1)
  assert.equal(diagnostics.confirmed, 1)
  assert.equal(diagnostics.read, 1)
  assert.equal(diagnostics.found, 1)
  assert.equal(diagnostics.entries, 4)
  assert.match(diagnostics.details[0].result, /主描述文件 1.*操作成功 1.*刷新摘要 1.*确认到期 1/)
  assert.doesNotMatch(JSON.stringify(diagnostics), /com\.kdt|FetchProvisioningProfiles|\/logs\//)
  files.set('/logs/console.log', log.replaceAll('2026-12-29T', '2026-12-30T').replace('2027-01-05', '2027-01-06'))
  const current = await readWidgetState(settings)
  assert.equal(current.snapshot.app.expiresAt, Date.UTC(2027, 0, 6, 1, 32, 53))
  assert.equal(current.stale, false)
  assert.equal(current.changed, true)
  assert.equal((await readWidgetState({ ...settings, logBookmark: 'other' })).snapshot, undefined)
  files.set('/logs/console.log', start(id) + profile(id, expiry))
  assert.deepEqual((await readWidgetState(settings)).snapshot, current.snapshot)
  globalThis.FileManager.bookmarkedPath = () => null
  const cached = await readWidgetState(settings)
  assert.deepEqual(cached.snapshot, current.snapshot)
  assert.equal(cached.stale, true)
  assert.equal(cached.changed, false)
  assert.doesNotMatch(JSON.stringify([...store]), /FetchProvisioningProfiles/)
  globalThis.FileManager.bookmarkedPath = () => '/logs'
  files.set('/logs/console.log', (start(id) + finish(id, 'deactivate')).replaceAll('2026-12-29T', '2026-12-31T'))
  assert.equal((await readWidgetState(settings)).snapshot, undefined)
  files.clear()
  assert.match((await readWidgetState(settings)).error, /ConsoleLogs/)
})

test('reads iPhone NSFileTypeRegular logs but skips native directories', async t => {
  globalThis.Storage = { get: () => null, set: () => true }
  const name = 'console_20261229_092931_376.log'
  const readAsString = t.mock.fn(async () => log)
  globalThis.FileManager = {
    bookmarkedPath: () => '/logs',
    readDirectory: async () => [name, 'console.log'],
    isLink: async () => false,
    stat: async path => ({ type: path.endsWith(name) ? 'NSFileTypeRegular' : 'NSFileTypeDirectory', size: 161129, modificationDate: 1 }),
    readAsString
  }
  t.after(() => {
    delete globalThis.Storage
    delete globalThis.FileManager
  })
  const diagnostics = newLogDiagnostics()
  const state = await readWidgetState({ ...getSettings(), logBookmark: 'picked' }, { diagnostics })
  assert.deepEqual(
    readAsString.mock.calls.map(call => call.arguments[0]),
    [`/logs/${name}`]
  )
  assert.equal(diagnostics.read, 1)
  assert.equal(diagnostics.confirmed, 1)
  assert.equal(state.snapshot.app.expiresAt, expiresAt)
})

test('diagnostics distinguish filtered files, failed reads and incomplete renewals without exposing paths or log contents', async t => {
  const names = ['console.log', ...Array.from({ length: 5 }, (_, i) => `console_20261229_09293${i}_376.log`)]
  globalThis.Storage = { get: () => null, set: () => true }
  globalThis.FileManager = {
    bookmarkedPath: () => '/private/sample',
    readDirectory: async () => names,
    isLink: async path => path.endsWith(names[1]),
    stat: async path => ({
      type: path.endsWith(names[2]) ? 'regular' : 'file',
      size: path.endsWith(names[3]) ? 0 : path.endsWith(names[4]) ? 13 * 1024 * 1024 : 100,
      modificationDate: 2
    }),
    readAsString: async path => {
      if (path.endsWith(names[5])) throw new Error('private/sample')
      return start(id) + profile(id, expiry)
    }
  }
  t.after(() => {
    delete globalThis.Storage
    delete globalThis.FileManager
  })
  const diagnostics = newLogDiagnostics()
  const state = await readWidgetState({ ...getSettings(), logBookmark: 'logs' }, { diagnostics })
  assert.equal(state.snapshot, undefined)
  assert.equal(diagnostics.found, 6)
  assert.equal(diagnostics.details.length, 6)
  assert.equal(diagnostics.read, 1)
  assert.equal(diagnostics.confirmed, 0)
  const report = JSON.stringify(diagnostics)
  for (const text of ['符号链接', '类型 regular', '0 字节', '超过 12 MB', '读取文本失败', '主描述文件 1']) assert.ok(report.includes(text))
  assert.doesNotMatch(report, /private|com\.kdt|FetchProvisioningProfiles/)
})
