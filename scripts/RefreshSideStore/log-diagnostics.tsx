import { Button, HStack, List, Navigation, NavigationStack, Section, Spacer, Text, VStack, useState } from 'scripting'
import type { LogDiagnostics } from './console-logs'
import type { WidgetState } from './runtime'

function conclusion(report: LogDiagnostics, state: WidgetState) {
  if (!report.found) return state.error ?? '请检查日志目录'
  if (!report.read) return '没有读到日志正文，请查看下面的跳过或失败原因'
  if (!report.confirmed) return '已读取日志，但没有匹配到完整的续签或重装成功记录'
  if (!state.apps.length) return '找到到期记录，但对应应用已停用或移除'
  return `本次匹配到 ${report.confirmed} 条已确认的到期记录`
}

export function LogDiagnosticsView({ report, state }: { report: LogDiagnostics; state: WidgetState }) {
  const dismiss = Navigation.useDismiss()
  const [copied, setCopied] = useState(false)
  const summary = conclusion(report, state)
  const counts = [
    ['目录条目', report.entries],
    ['找到日志', report.found],
    ['本次检查', report.details.length],
    ['实际读取', report.read],
    ['匹配到期记录', report.confirmed],
    ['跳过缓存重读', report.unchanged]
  ] as const
  const warning = state.error && report.found && state.snapshot ? state.error : undefined

  async function copyReport() {
    const lines = [
      'RefreshSideStore · 日志读取诊断',
      summary,
      warning,
      ...counts.map(([label, value]) => `${label}：${value}`),
      ...report.details.map(({ name, result }) => `${name}：${result}`)
    ]
    try {
      await Pasteboard.setString(lines.filter(Boolean).join('\n'))
      setCopied(true)
    } catch {
      await Dialog.alert({ title: '复制失败', message: '请检查剪贴板权限，或截取诊断结果' })
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle="日志读取诊断"
        navigationBarTitleDisplayMode="inline"
        toolbar={{ confirmationAction: <Button title="完成" action={() => dismiss()} /> }}
      >
        <Section footer={<Text>本次直接读取原文件，不使用缓存代替匹配结果。报告不包含日志原文或完整路径</Text>}>
          <Text font="headline">{summary}</Text>
          {warning ? <Text foregroundStyle="systemOrange">{warning}</Text> : null}
          <Button title={copied ? '已复制诊断报告' : '复制诊断报告'} systemImage={copied ? 'checkmark' : 'doc.on.doc'} action={copyReport} />
        </Section>
        <Section header={<Text>读取统计</Text>}>
          {counts.map(([label, value]) => (
            <HStack key={label}>
              <Text>{label}</Text>
              <Spacer />
              <Text foregroundStyle="secondaryLabel">{value}</Text>
            </HStack>
          ))}
        </Section>
        {report.details.length ? (
          <Section header={<Text>逐文件检查</Text>}>
            {report.details.map(({ name, result }) => (
              <VStack key={name} alignment="leading" spacing={5}>
                <Text font="subheadline" fontWeight="medium">
                  {name}
                </Text>
                <Text font="footnote" foregroundStyle="secondaryLabel">
                  {result}
                </Text>
              </VStack>
            ))}
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}
