import {
  Button,
  type Color,
  ColorPicker,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Notification,
  Picker,
  ReorderableForEach,
  Script,
  Section,
  Text,
  Toggle,
  Widget,
  useObservable,
  useState
} from 'scripting'
import { type AppRecord, type AppSort, shortDate, sortApps } from './model'
import { DEFAULT_BACKGROUNDS, normalizeBackground } from './appearance'
import { newLogDiagnostics } from './console-logs'
import { LogDiagnosticsView } from './log-diagnostics'
import { type Settings, type WidgetState, getSettings, readWidgetState, saveSettings } from './runtime'

function SettingsView({ initialState }: { initialState: WidgetState }) {
  const [settings, setSettings] = useState(getSettings)
  const [state, setState] = useState(initialState)
  function updateSettings(next: Settings) {
    saveSettings(next)
    setSettings(next)
    Widget.reloadAll()
  }

  async function setBackground(key: 'lightBackground' | 'darkBackground', value: Color) {
    try {
      const color = normalizeBackground(value)
      if (!color) throw new Error('无法读取所选颜色，请重新选择')
      updateSettings({ ...getSettings(), [key]: color })
    } catch (error) {
      await Dialog.alert({ title: '背景颜色', message: error instanceof Error ? error.message : '颜色保存失败' })
    }
  }

  const [busy, setBusy] = useState(false)
  const dragActive = useObservable<any>(null)

  function selectLogs() {
    return perform(async () => {
      const folder = await DocumentPicker.pickDirectoryBookmark({ preferredName: 'SideStore ConsoleLogs' })
      if (!folder) return
      const next = { ...getSettings(), logBookmark: folder.bookmarkName }
      const result = await readWidgetState(next, { selectedPath: folder.path, force: true })
      if (result.error && !result.snapshot && settings.logBookmark) {
        throw new Error(`${result.error}，已保留原日志目录`)
      }
      updateSettings(next)
      setState(result)
    })
  }

  function reloadLogs(diagnose: boolean) {
    return perform(async () => {
      const diagnostics = diagnose ? newLogDiagnostics() : undefined
      const result = await readWidgetState(getSettings(), { force: true, diagnostics })
      setState(result)
      Widget.reloadAll()
      if (diagnostics) await Navigation.present({ element: <LogDiagnosticsView report={diagnostics} state={result} /> })
    })
  }

  function showOrderedApps(apps: AppRecord[]) {
    const app = apps[0]
    const snapshot = app ? { app, readAt: app.refreshedAt } : undefined
    setState({ ...state, apps, snapshot })
  }

  function setAppSort(sort: AppSort) {
    const next = { ...settings, appSort: sort }
    updateSettings(next)
    showOrderedApps(sortApps(state.apps, sort, next.appOrder))
  }

  function moveApp(indices: number[], newOffset: number) {
    const apps = [...state.apps]
    const from = indices[0]
    if (from === undefined || from < 0 || from >= apps.length) return
    const [moved] = apps.splice(from, 1)
    const destination = Math.max(0, Math.min(newOffset > from ? newOffset - 1 : newOffset, apps.length))
    apps.splice(destination, 0, moved)
    const next = { ...settings, appSort: 'manual' as const, appOrder: apps.map(app => app.bundleIdentifier) }
    updateSettings(next)
    showOrderedApps(apps)
  }

  async function perform(task: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await task()
    } catch (error) {
      await Dialog.alert({ title: 'SideStore 小组件', message: error instanceof Error ? error.message : '操作失败' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <NavigationStack>
      <List navigationTitle="SideStore 小组件" navigationBarTitleDisplayMode="inline">
        <Section
          header={<Text>续签日志</Text>}
          footer={
            <Text>
              {settings.logBookmark ? '小组件刷新时自动检查新日志' : '请选择「在我的 iPhone → LiveContainer → SideStore → Documents → ConsoleLogs」原始文件夹'}
            </Text>
          }
        >
          <Button
            title={settings.logBookmark ? '重新选择 ConsoleLogs 文件夹' : '选择 ConsoleLogs 文件夹'}
            systemImage="folder"
            disabled={busy}
            action={selectLogs}
          />
          {settings.logBookmark ? (
            <>
              <Button title={busy ? '正在读取…' : '重新读取日志'} systemImage="arrow.clockwise" disabled={busy} action={() => reloadLogs(false)} />
              <Button title="日志读取诊断" systemImage="stethoscope" disabled={busy} action={() => reloadLogs(true)} />
            </>
          ) : null}
          {state.error && settings.logBookmark ? (
            <Text font="caption" foregroundStyle="systemOrange">
              {state.error}
            </Text>
          ) : null}
        </Section>
        <Section>
          <Button
            title="预览小号组件"
            systemImage="square"
            disabled={busy}
            action={() =>
              perform(async () => {
                await Widget.preview({ family: 'systemSmall' })
              })
            }
          />
          <Button
            title="预览中号组件"
            systemImage="rectangle"
            disabled={busy}
            action={() =>
              perform(async () => {
                await Widget.preview({ family: 'systemMedium' })
              })
            }
          />
        </Section>

        <Section header={<Text>签名到期时间</Text>}>
          <Text font="headline">{state.snapshot?.app.name ?? '暂无到期记录'}</Text>
          {state.snapshot ? <Text foregroundStyle="secondaryLabel">到期 {shortDate(state.snapshot.app.expiresAt)}</Text> : null}
          {state.snapshot ? (
            <Text font="caption" foregroundStyle="secondaryLabel">
              {state.stale ? '缓存 · ' : ''}
              日志确认 {shortDate(state.snapshot.readAt)}
            </Text>
          ) : null}
          {state.apps.length > 1 ? (
            <>
              <Picker
                title="列表排序"
                value={settings.appSort}
                pickerStyle="segmented"
                onChanged={(value: unknown) => setAppSort(value === 'manual' ? 'manual' : value === 'name' ? 'name' : 'expiry')}
              >
                <Text tag="manual">手动</Text>
                <Text tag="expiry">即将到期</Text>
                <Text tag="name">名称</Text>
              </Picker>
              <Text font="caption" foregroundStyle="secondaryLabel">
                手动排序时可拖动右侧手柄，马蹄圈显示第一项
              </Text>
              <ReorderableForEach
                active={dragActive}
                data={state.apps.map((app: AppRecord) => ({ id: app.bundleIdentifier, app }))}
                onMove={moveApp}
                builder={({ id, app }: { id: string; app: AppRecord }, index) => (
                  <HStack key={id} spacing={8}>
                    <Image
                      systemName={index === 0 ? 'gauge.with.dots.needle.67percent' : 'app.fill'}
                      foregroundStyle={index === 0 ? 'systemGreen' : 'secondaryLabel'}
                    />
                    <Text font="subheadline" lineLimit={1}>
                      {app.name}
                    </Text>
                    <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                      {app.bundleIdentifier}
                    </Text>
                    <Text font="caption" foregroundStyle={app.expiresAt <= Date.now() ? 'systemRed' : 'secondaryLabel'}>
                      {shortDate(app.expiresAt)}
                    </Text>
                    <Image systemName="line.3.horizontal" foregroundStyle="tertiaryLabel" />
                  </HStack>
                )}
              />
            </>
          ) : null}
        </Section>

        <Section header={<Text>底部背景渐变</Text>} footer={<Text>开启“跟随进度颜色”后，底部渐变将自动联动马蹄圈指针颜色变化，无需手动调色。</Text>}>
          <Toggle
            title="跟随进度颜色"
            value={Boolean(settings.tintWithProgress)}
            onChanged={(enabled: boolean) => {
              updateSettings({ ...getSettings(), tintWithProgress: enabled })
            }}
          />
          {!settings.tintWithProgress ? (
            <>
              <ColorPicker
                title="明亮模式渐变色"
                value={settings.lightBackground}
                supportsOpacity={false}
                onChanged={value => setBackground('lightBackground', value)}
              />
              <ColorPicker
                title="暗黑模式渐变色"
                value={settings.darkBackground}
                supportsOpacity={false}
                onChanged={value => setBackground('darkBackground', value)}
              />
              <Button
                title="恢复默认渐变"
                disabled={busy}
                action={() =>
                  perform(async () => {
                    HapticFeedback.lightImpact()
                    updateSettings({ ...getSettings(), lightBackground: DEFAULT_BACKGROUNDS.light, darkBackground: DEFAULT_BACKGROUNDS.dark })
                    await Dialog.alert({ title: '已恢复', message: '背景渐变颜色已恢复为默认预设！' })
                  })
                }
              />
            </>
          ) : null}
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  const settings = getSettings()
  const rawParam = (Widget.parameter ?? '').trim()
  const action = (Script.queryParameters.action ?? '').trim()

  // 兼容旧组件参数和快捷指令链接，只更新日志倒计时
  if (settings.logBookmark && (rawParam === 'scan' || rawParam === '扫描自签' || action === 'scan')) {
    try {
      await Script.requestAccess(['fileSystem'])
      const state = await readWidgetState(settings)
      Widget.reloadAll()
      if (state.error || !state.snapshot) throw new Error(state.error ?? '未找到续签记录')
      await Notification.schedule({ title: `${state.snapshot.app.name} 到期：${shortDate(state.snapshot.app.expiresAt)}`, silent: true })
    } catch (error) {
      await Notification.schedule({
        title: '读取续签日志失败',
        body: error instanceof Error ? error.message : String(error),
        silent: true
      })
    } finally {
      Script.exit()
    }
    return
  }

  if (action === 'sidestore' || action === 'livecontainer') {
    const url = action === 'sidestore' ? settings.sideStoreURL : settings.liveContainerURL
    if (!(await Safari.openURL(url))) await Dialog.alert({ title: '打开失败', message: '请检查客户端 URL 设置' })
    Script.exit()
    return
  }
  await Script.requestAccess(['fileSystem'])
  await Navigation.present({ element: <SettingsView initialState={await readWidgetState(settings)} /> })
  Script.exit()
}
run()
