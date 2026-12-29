import { Intent, Script, Widget } from 'scripting'
import { getSettings, readWidgetState } from './runtime'

async function run() {
  try {
    const state = await readWidgetState(getSettings())
    Widget.reloadAll()
    const snapshot = state.snapshot
    Script.exit(
      Intent.json({
        ok: Boolean(snapshot) && !state.stale,
        estimated: false,
        stale: state.stale,
        source: 'ConsoleLogs',
        expiresAt: snapshot ? new Date(snapshot.app.expiresAt).toISOString() : null,
        confirmedAt: snapshot ? new Date(snapshot.readAt).toISOString() : null,
        apps: state.apps.length,
        message: state.error ?? '已读取最近确认的续签记录'
      })
    )
  } catch (error) {
    Script.exit(Intent.json({ ok: false, message: error instanceof Error ? error.message : '读取失败' }))
  }
}
run()
