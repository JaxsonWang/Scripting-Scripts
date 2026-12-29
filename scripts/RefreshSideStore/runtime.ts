import type { Color } from 'scripting'
import { type AppRecord, type AppSort, sortApps } from './model'
import { DEFAULT_BACKGROUNDS, normalizeBackground } from './appearance'
import { type LogReadOptions, readConsoleLogs } from './console-logs'

export type Settings = {
  logBookmark?: string
  sideStoreURL: string
  liveContainerURL: string
  totalDays: number
  appSort: AppSort
  appOrder: string[]
  // Retain stored key names for compatibility; these colors only tint the lower background.
  lightBackground: Color
  darkBackground: Color
  tintWithProgress?: boolean
}
export type Snapshot = { app: AppRecord; readAt: number }
export type WidgetState = { snapshot?: Snapshot; apps: AppRecord[]; stale: boolean; error?: string; changed: boolean }

export function getSettings(): Settings {
  const saved = Storage.get<Partial<Settings>>('settings-v1')
  return {
    logBookmark: saved?.logBookmark,
    sideStoreURL: saved?.sideStoreURL ?? 'sidestore://',
    liveContainerURL: saved?.liveContainerURL ?? 'livecontainer://',
    totalDays: saved?.totalDays ?? 7,
    appSort: saved?.appSort === 'manual' || saved?.appSort === 'name' ? saved.appSort : 'expiry',
    appOrder: Array.isArray(saved?.appOrder) ? saved.appOrder.filter((id): id is string => typeof id === 'string') : [],
    tintWithProgress: Boolean(saved?.tintWithProgress),
    lightBackground: normalizeBackground(saved?.lightBackground ?? '') ?? DEFAULT_BACKGROUNDS.light,
    darkBackground: normalizeBackground(saved?.darkBackground ?? '') ?? DEFAULT_BACKGROUNDS.dark
  }
}

export function saveSettings(settings: Settings) {
  if (!Storage.set('settings-v1', settings)) throw new Error('设置保存失败')
}

export function lastWidgetError(bookmark: string) {
  return Storage.get<string>(`widget-read-error:${bookmark}`)
}

export function recordWidgetRead(bookmark: string, error?: string) {
  if (lastWidgetError(bookmark) === (error ?? null)) return
  const key = `widget-read-error:${bookmark}`
  if (!error) Storage.remove(key)
  else if (!Storage.set(key, error)) console.warn('未能保存小组件读取状态')
}

export async function readWidgetState(settings: Settings, options?: LogReadOptions): Promise<WidgetState> {
  if (!settings.logBookmark) {
    return { apps: [], stale: true, changed: false, error: '请先打开 RefreshSideStore，选择 ConsoleLogs 文件夹' }
  }
  const { apps, error, changed } = await readConsoleLogs(settings.logBookmark, options)
  const ordered = sortApps(apps, settings.appSort, settings.appOrder)
  const app = ordered[0]
  const snapshot = app ? { app, readAt: app.refreshedAt } : undefined
  return { snapshot, apps: ordered, stale: Boolean(error), error, changed }
}
