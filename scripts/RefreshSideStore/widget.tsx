import { Widget } from 'scripting'
import { nextWidgetReload } from './model'
import { getSettings, readWidgetState, recordWidgetRead } from './runtime'
import { WidgetView } from './view'
import { ShortcutDiagnostics } from './shortcut_diagnostics'

async function run() {
  if (Widget.parameter === 'debug-shortcut') {
    Widget.present(<ShortcutDiagnostics />)
    return
  }
  const settings = getSettings()
  const state = await readWidgetState(settings)
  if (settings.logBookmark) recordWidgetRead(settings.logBookmark, state.error)
  const now = Date.now()
  const medium = Widget.family === 'systemMedium'
  Widget.present(<WidgetView state={state} settings={settings} now={now} medium={medium} />, {
    reloadPolicy: { policy: 'after', date: nextWidgetReload(state.apps.slice(0, medium ? 3 : 1), now) }
  })
}
run()
