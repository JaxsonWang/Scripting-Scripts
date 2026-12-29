import type { AppRecord } from './model'

type LogEvent = { id: string; at: number; expiresAt?: number }
type Pending = { expiresAt?: number; success?: boolean }
type LogCache = { events: LogEvent[]; files: Record<string, string> }

export type LogDiagnostics = {
  entries: number
  found: number
  read: number
  unchanged: number
  confirmed: number
  details: { name: string; result: string }[]
}

export type LogReadOptions = { selectedPath?: string; force?: boolean; diagnostics?: LogDiagnostics }

export function newLogDiagnostics(): LogDiagnostics {
  return { entries: 0, found: 0, read: 0, unchanged: 0, confirmed: 0, details: [] }
}

const MAIN_ID = 'com.kdt.livecontainer'

function parseUTC(value: string) {
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d \+0000$/.test(value)) return
  const iso = value.replace(' ', 'T').replace(' +0000', 'Z')
  const date = Date.parse(iso)
  return Number.isFinite(date) && new Date(date).toISOString() === iso.replace('Z', '.000Z') ? date : undefined
}

// 同一日志可能并行处理多个 App，只按完整标识关联同一次操作
export function parseConsoleLog(text: string): LogEvent[] {
  const events: LogEvent[] = []
  const pending = new Map<string, Pending>()
  let batch = false
  let summary: { at: number; operation?: string; id?: string } | undefined
  let selfExpiry: number | undefined
  let selfConfirmed = false
  let selfRecord = false
  let matchedSelf = false

  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    if (line.startsWith('|') && summary) {
      const field = /^\|\s*• (Operation|App ID|Status):\s*([\w.-]+)\s*\|$/.exec(line)
      if (!field) continue
      const [, key, value] = field
      if (key === 'Operation') summary.operation = value
      if (key === 'App ID') summary.id = value
      if (key !== 'Status' || !summary.id) continue
      const { at, operation, id } = summary
      const record = pending.get(id)
      if (record?.success && value === 'SUCCESS') {
        if (operation === 'refresh' && record.expiresAt && !batch) {
          events.push({ id, at, expiresAt: record.expiresAt })
        } else if (operation === 'deactivate' || operation === 'remove') {
          events.push({ id, at })
        }
      }
      pending.delete(id)
      summary = undefined
      continue
    }
    if (selfRecord && line.startsWith('  • ')) {
      if (line.includes('bundleID:')) matchedSelf = line.trim() === `• bundleID: '${MAIN_ID}'`
      if (matchedSelf && line.includes('expirationDate:')) selfExpiry = parseUTC(line.split('expirationDate: ')[1] ?? '')
      continue
    }
    const entry = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}) \[D\]: (.*)$/.exec(line)
    if (!entry) continue
    const [, timestamp, message] = entry
    summary = undefined
    selfRecord = false
    if (message === 'Operation Summary:') {
      const at = Date.parse(timestamp)
      if (Number.isFinite(at)) summary = { at }
    } else if (message.startsWith('[PipelineRunner] Configured pipeline')) {
      pending.clear()
      // 蜂窝批量安装在各项操作返回之后完成，单项成功不是最终结果
      batch = message.includes('isCellularRefreshGroup = true') && !message.includes('for 1 operation(s)')
    } else if (message.startsWith('[AppManager] performOperation:')) {
      const action = /^\[AppManager\] performOperation: (Starting execution|Execution SUCCESS|Execution FAILED) for app: ([\w.-]+)(?: with error:.*)?$/.exec(
        message
      )
      if (!action) continue
      const [, result, id] = action
      if (result === 'Starting execution') pending.set(id, {})
      else if (result === 'Execution FAILED') pending.delete(id)
      else {
        const record = pending.get(id)
        if (record) record.success = true
      }
    } else if (message.startsWith('[FetchProvisioningProfiles] Main profile prepared successfully for ')) {
      const match = / for ([\w.-]+), expiration: (.+)$/.exec(message)
      const record = match && pending.get(match[1])
      if (match && record && !record.success) record.expiresAt = parseUTC(match[2])
    } else if (message === '[DatabaseManager] reconcileSelfFromSelfBinary: Completed') {
      selfRecord = true
      matchedSelf = false
      selfExpiry = undefined
      selfConfirmed = false
    } else if (message.startsWith('[AppDelegate] reconcileSelfReinstallation: App reinstallation confirmed')) {
      selfConfirmed = true
    } else if (message === '[AppDelegate] reconcileSelfReinstallation: Database successfully updated and saved.') {
      const at = Date.parse(timestamp)
      if (selfConfirmed && selfExpiry && Number.isFinite(at)) events.push({ id: MAIN_ID, at, expiresAt: selfExpiry })
      selfConfirmed = false
      selfExpiry = undefined
    }
  }
  return events
}

// 只显示固定字段的统计，不复制原文、应用标识、系统错误或目录路径
function describeLog(text: string, confirmed: number, removed: number) {
  const profiles = text.match(/Main profile prepared successfully for /g)?.length ?? 0
  const successes = text.match(/Execution SUCCESS for app:/g)?.length ?? 0
  const refreshes = text.match(/Operation:\s*refresh\s*\|/g)?.length ?? 0
  const parts = [`已读 ${text.length} 字符`, `主描述文件 ${profiles}`, `操作成功 ${successes}`, `刷新摘要 ${refreshes}`, `确认到期 ${confirmed}`]
  if (removed) parts.push(`停用或移除 ${removed}`)
  if (text.includes('isCellularRefreshGroup = true')) parts.push('含蜂窝刷新')
  return parts.join(' · ')
}

export async function readConsoleLogs(bookmark: string, { selectedPath, force, diagnostics }: LogReadOptions = {}) {
  const key = `sidestore-logs-v1:${bookmark}`
  const cached = Storage.get<LogCache>(key)
  const latest = new Map(cached?.events.map(event => [event.id, event]))
  const files: Record<string, string> = {}
  let changed = false
  let error: string | undefined
  let directoryError = '日志目录暂不可用，请在 Scripting 中重试或重新授权'
  try {
    const directory = selectedPath ?? FileManager.bookmarkedPath(bookmark)
    if (!directory) throw new Error(directoryError)
    const root = directory.replace(/\/+$/, '') + '/'
    directoryError = '无法列出日志目录，请检查文件夹授权'
    const entries = await FileManager.readDirectory(directory)
    const names = entries
      .map(name => (name.startsWith(root) ? name.slice(root.length) : name))
      .filter(name => /^console(?:[-_]\d{8}_\d{6}(?:_\d+)?)?\.log$/i.test(name))
      .sort((a, b) => b.replace('-', '_').localeCompare(a.replace('-', '_')))
    // 关闭轮换时只写 console.log，不能让它被旧的时间戳文件挤掉
    const recent = names.filter(name => name !== 'console.log').slice(0, 32)
    if (names.includes('console.log')) recent.unshift('console.log')
    if (diagnostics) {
      diagnostics.entries = entries.length
      diagnostics.found = names.length
    }
    if (!names.length) {
      directoryError = '未找到 console 日志，请选择 SideStore → Documents → ConsoleLogs'
      throw new Error(directoryError)
    }
    for (const name of recent) {
      const path = root + name
      let stage = '检查链接'
      try {
        if (await FileManager.isLink(path)) {
          diagnostics?.details.push({ name, result: '跳过：符号链接' })
          continue
        }
        stage = '检查文件属性'
        const stat = await FileManager.stat(path)
        // 部分 iOS 版本返回 Foundation 的原始文件类型名
        const isRegularFile = stat.type === 'file' || stat.type === 'NSFileTypeRegular'
        if (!isRegularFile || !stat.size) {
          const type = /^[a-zA-Z]{1,40}$/.test(stat.type) ? stat.type : '未知'
          const size = Number.isFinite(stat.size) ? `${stat.size} 字节` : '大小未知'
          diagnostics?.details.push({ name, result: `跳过：类型 ${type} · ${size}` })
          continue
        }
        const stamp = `${stat.modificationDate}:${stat.size}`
        const unchanged = cached?.files[name] === stamp
        if (force || diagnostics || !unchanged) {
          if (stat.size > 12 * 1024 * 1024) {
            diagnostics?.details.push({ name, result: '跳过：文件超过 12 MB' })
            error = '有日志超过 12 MB 未读取，请在 SideStore 开启启动时轮换日志'
            continue
          }
          stage = '读取文本'
          const text = await FileManager.readAsString(path)
          if (diagnostics) {
            diagnostics.read++
            if (unchanged) diagnostics.unchanged++
          }
          stage = '解析日志'
          const parsed = parseConsoleLog(text)
          if (diagnostics) {
            const confirmed = parsed.filter(event => event.expiresAt != null).length
            diagnostics.confirmed += confirmed
            diagnostics.details.push({ name, result: (unchanged ? '原缓存命中 · ' : '') + describeLog(text, confirmed, parsed.length - confirmed) })
          }
          for (const event of parsed) {
            const previous = latest.get(event.id)
            if (!previous || event.at > previous.at || (event.at === previous.at && event.expiresAt !== previous.expiresAt)) {
              latest.set(event.id, event)
              changed = true
            }
          }
        }
        files[name] = stamp
      } catch {
        diagnostics?.details.push({ name, result: `${stage}失败` })
        error = '部分日志暂时无法读取，请在 Scripting 中重试'
      }
    }
    const events = [...latest.values()]
    directoryError = '日志结果未能保存，请在 Scripting 中重试'
    const filesChanged =
      !cached || Object.keys(files).length !== Object.keys(cached.files).length || Object.keys(files).some(name => files[name] !== cached.files[name])
    if ((changed || filesChanged) && !Storage.set(key, { files, events })) {
      error = directoryError
      changed = false
    }
  } catch {
    error = directoryError
    changed = false
  }
  const apps: AppRecord[] = []
  for (const { id, at, expiresAt } of latest.values()) {
    if (!expiresAt) continue
    const name = id === MAIN_ID ? 'LiveContainer' : id.split('.').pop() || id
    apps.push({ name, bundleIdentifier: id, expiresAt, refreshedAt: at })
  }
  if (!apps.length && !error) error = '未找到已确认的续签记录，请在 SideStore 刷新全部后重新读取'
  return { apps, error, changed }
}
