import type { PayOrder } from '@/types'
import { canShowPayMatchReview } from '@/utils/order'

export type CashierAiOrder = Pick<PayOrder, 'matchAiStatus' | 'matchAiConfidence' | 'matchAiAnalysis' | 'matchAiAction'>

export function showCashierAi(order?: CashierAiOrder | null): boolean {
  return !!order?.matchAiStatus
}

/** 待审核且 AI 分析失败时，可手动重新分析 */
export function canRetryCashierAi(order?: PayOrder | null): boolean {
  return order?.matchAiStatus === 'failed' && canShowPayMatchReview(order)
}

export function cashierAiTagLabel(order?: CashierAiOrder | null): string {
  const status = order?.matchAiStatus
  if (status === 'pending') return 'AI 分析中'
  if (status === 'failed') return 'AI 分析失败'
  if (status === 'done') {
    const confidence = order?.matchAiConfidence
    return confidence == null ? 'AI' : `AI ${confidence}`
  }
  return ''
}

export function cashierAiTagType(order?: CashierAiOrder | null): 'success' | 'warning' | 'danger' | 'info' {
  const status = order?.matchAiStatus
  if (status === 'pending') return 'info'
  if (status === 'failed') return 'danger'
  if (status !== 'done') return 'info'
  const first = (order?.matchAiAnalysis || '').split('\n')[0] || ''
  if (first.includes('【核对通过】')) return 'success'
  if (first.includes('【需人工核实】')) return 'warning'
  if (first.includes('【发现问题】')) return 'danger'
  return 'info'
}

export function cashierAiActionLabel(action?: string | null): string {
  if (action === 'approved') return 'AI 已通过'
  if (action === 'receipt') return 'AI 要求回单'
  if (action === 'manual') return '转人工'
  return ''
}

export function cashierAiActionType(action?: string | null): 'success' | 'warning' | 'info' {
  if (action === 'approved') return 'success'
  if (action === 'receipt') return 'warning'
  return 'info'
}

export const CASHIER_AI_APP_LABELS: Record<string, string> = {
  all: '全部',
  alipay: '支付宝',
  wechat: '微信',
  bank: '银行卡',
}

export function cashierAiAppLabel(app?: string | null): string {
  if (!app) return '全部'
  return CASHIER_AI_APP_LABELS[app] || app
}

export function cashierAiImageKindLabel(kind?: string | null): string {
  if (kind === 'genuine') return '真实样例'
  if (kind === 'fake') return '伪造样例'
  return kind || '-'
}

export function cashierAiSuggestionLabel(suggestion?: string | null): string {
  if (suggestion === 'pass') return '核对通过'
  if (suggestion === 'suspicious') return '发现问题'
  if (suggestion === 'review') return '需人工核实'
  return suggestion || '-'
}

export function cashierAiHumanResultLabel(result?: string | null): string {
  if (result === 'approved') return '通过'
  if (result === 'rejected') return '驳回'
  if (result === 'abnormal') return '异常'
  return result || '-'
}

export function cashierAiVerdictLabel(verdict?: string | null): string {
  if (verdict === 'missed') return '漏判'
  if (verdict === 'false_alarm') return '误报'
  if (verdict === 'agree') return '一致'
  if (verdict === 'neutral') return '需复核'
  return verdict || '-'
}

export function cashierAiRateText(rate?: number | null): string {
  if (rate == null || Number.isNaN(Number(rate))) return '-'
  return `${Number(rate).toFixed(1)}%`
}

export function cashierAiStageLabel(stage?: string | null): string {
  if (stage === 'review') return '复审'
  if (stage === 'primary') return '初审'
  return stage || '-'
}

export type CashierAiAnalysisPart = { text: string; orderNo?: string }

export type CashierAiCheckResult = 'fail' | 'unknown' | 'pass'

export type CashierAiAnalysisBlock =
  | { kind: 'conclusion'; text: string; tone: 'fail' | 'unknown' | 'pass' | 'plain' }
  | { kind: 'summary'; text: string }
  | { kind: 'note'; text: string }
  | { kind: 'check'; result: CashierAiCheckResult; title: string; detail: string; percent: string | null }
  | { kind: 'hint'; text: string }

export function isCashierAiHintLine(line: string): boolean {
  return line.trimStart().startsWith('ⓘ')
}

/** 按行首符号给 AI 分析逐行着色。历史 ⓘ 行仍按提示样式展示。 */
export function cashierAiLineClass(line: string): string {
  const text = line.trimStart()
  if (text.startsWith('ⓘ')) return 'is-hint'
  if (text.startsWith('✗') || text.startsWith('×') || text.startsWith('【发现问题】')) return 'is-fail'
  if (text.startsWith('?') || text.startsWith('【需人工核实】')) return 'is-unknown'
  if (text.startsWith('✓') || text.startsWith('【核对通过】')) return 'is-pass'
  return ''
}

export function splitCashierAiAnalysisLine(line: string): CashierAiAnalysisPart[] {
  const parts: CashierAiAnalysisPart[] = []
  const re = /订单\s+([A-Za-z0-9_-]+)/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = re.exec(line))) {
    if (match.index > last) parts.push({ text: line.slice(last, match.index) })
    parts.push({ text: match[0], orderNo: match[1] })
    last = match.index + match[0].length
  }
  if (last < line.length) parts.push({ text: line.slice(last) })
  return parts.length ? parts : [{ text: line }]
}

export function cashierAiAnalysisLines(text?: string | null): string[] {
  if (!text) return []
  return text.replace(/\r\n/g, '\n').split('\n')
}

function conclusionTone(line: string): 'fail' | 'unknown' | 'pass' | 'plain' {
  if (line.includes('【发现问题】')) return 'fail'
  if (line.includes('【需人工核实】')) return 'unknown'
  if (line.includes('【核对通过】')) return 'pass'
  return 'plain'
}

function parseCheckLine(line: string, result: CashierAiCheckResult): CashierAiAnalysisBlock {
  const body = line.replace(/^[✗×?✓]\s*/, '').trim()
  const colon = body.search(/[：:]/)
  const title = (colon >= 0 ? body.slice(0, colon) : body).trim()
  const detail = colon >= 0 ? body.slice(colon + 1).trim() : ''
  const percentMatch = `${title} ${detail}`.match(/占\s*(\d+(?:\.\d+)?)\s*%/)
  return {
    kind: 'check',
    result,
    title: title || body,
    detail,
    percent: percentMatch ? `${percentMatch[1]}%` : null,
  }
}

/** 把 AI 分析多行文本拆成结论、摘要、核对项，便于按审单卡片展示。 */
export function parseCashierAiAnalysis(text?: string | null): CashierAiAnalysisBlock[] {
  const blocks: CashierAiAnalysisBlock[] = []
  for (const raw of cashierAiAnalysisLines(text)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('【')) {
      blocks.push({ kind: 'conclusion', text: line, tone: conclusionTone(line) })
      continue
    }
    if (/^AI[：:]/.test(line)) {
      blocks.push({ kind: 'summary', text: line.replace(/^AI[：:]\s*/, '') })
      continue
    }
    if (line.startsWith('✗') || line.startsWith('×')) {
      blocks.push(parseCheckLine(line, 'fail'))
      continue
    }
    if (line.startsWith('?')) {
      blocks.push(parseCheckLine(line, 'unknown'))
      continue
    }
    if (line.startsWith('✓')) {
      blocks.push(parseCheckLine(line, 'pass'))
      continue
    }
    if (line.startsWith('ⓘ')) {
      blocks.push({ kind: 'hint', text: line })
      continue
    }
    blocks.push({ kind: 'note', text: line })
  }
  return blocks
}
