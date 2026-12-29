export const DAY_MS = 86400000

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
  // Round to 1 decimal place (e.g. >= 6.95 days rounds to 7.0, < 6.95 days rounds to 6.9).
  return {
    text: days >= 1 ? (Math.round(days * 10) / 10).toFixed(1) : remaining > 0 ? '<1' : '0',
    unit: '天',
    progress: Math.max(0, Math.min(1, days / Math.max(1, totalDays))),
    expired: expiresAt <= now
  }
}

export function shortDate(ms?: number): string {
  if (ms == null) return '尚未配置'
  const d = new Date(ms)
  const p = (v: number) => String(v).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
