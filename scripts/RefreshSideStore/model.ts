export const DAY_MS = 86400000
const TENTH_DAY_MS = DAY_MS / 10

export type AppRecord = {
  name: string
  bundleIdentifier: string
  expiresAt: number
  refreshedAt: number
}

export type AppSort = 'manual' | 'expiry' | 'name'

// 排序后的首项用于小组件的倒计时
export function sortApps(apps: AppRecord[], sort: AppSort, manualOrder: string[] = []): AppRecord[] {
  const positions = new Map(manualOrder.map((identifier, index) => [identifier, index]))
  return [...apps].sort((a, b) => {
    if (sort === 'manual') {
      const aPosition = positions.get(a.bundleIdentifier) ?? Number.MAX_SAFE_INTEGER
      const bPosition = positions.get(b.bundleIdentifier) ?? Number.MAX_SAFE_INTEGER
      if (aPosition !== bPosition) return aPosition - bPosition
    }
    const result = sort === 'name' ? a.name.localeCompare(b.name, 'zh-CN') : a.expiresAt - b.expiresAt || a.name.localeCompare(b.name, 'zh-CN')
    return result || a.bundleIdentifier.localeCompare(b.bundleIdentifier)
  })
}

export function countdown(expiresAt: number | undefined, now: number, totalDays: number) {
  if (expiresAt == null || !Number.isFinite(expiresAt)) {
    return { text: '—', unit: '', progress: 0, expired: false }
  }
  const remaining = Math.max(0, expiresAt - now)
  const days = remaining / DAY_MS
  // 用整数毫秒划分 0.1 天的边界，避免高估剩余时间
  return {
    text: days >= 1 ? (Math.floor(remaining / TENTH_DAY_MS) / 10).toFixed(1) : remaining > 0 ? '<1' : '0',
    unit: '天',
    progress: Math.max(0, Math.min(1, days / Math.max(1, totalDays))),
    expired: expiresAt <= now
  }
}

// 秒数由系统计时器更新，常规日志检查不需要跟随秒数刷新
export function nextWidgetReload(apps: AppRecord[], now: number): Date {
  let next = now + 30 * 60_000
  for (const { expiresAt } of apps) {
    const remaining = expiresAt - now
    if (remaining <= 0 || !Number.isFinite(remaining)) continue
    const change = remaining < DAY_MS ? expiresAt : now + (remaining % TENTH_DAY_MS) + 1000
    next = Math.min(next, change)
  }
  return new Date(next)
}

export function shortDate(ms?: number): string {
  if (ms == null) return '尚未配置'
  const d = new Date(ms)
  const p = (v: number) => String(v).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
