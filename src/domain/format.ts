import type {
  BillingWorkflowStatus,
  FixedFeeChoice,
  OperationEventKind,
  PayRole,
  PaymentWorkflowStatus,
  Severity,
  TravelMode,
  Verdict,
} from '@/domain/types'

export function formatYen(value: number): string {
  return `${new Intl.NumberFormat('ja-JP').format(value)}円`
}

export function formatDays(value: number): string {
  return `${new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 }).format(value)}人日`
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  match: '一致',
  review: '要確認',
  reject: '差戻し',
  hold: '承認待ち',
}

export const SEVERITY_LABEL: Record<Severity, string> = {
  info: '参考',
  warn: '確認',
  block: '不一致',
}

export const ROLE_LABEL: Record<PayRole, string> = {
  leader: 'リーダー',
  member: 'メンバー',
  observer: 'オブザーバー',
  witness: 'ウィットネス',
  witness_leader: 'リーダー登用ウィットネス',
  evaluator: '評価者',
  technical_expert: '技術専門家',
}

export const FIXED_FEE_LABEL: Record<FixedFeeChoice, string> = {
  A: 'A. 定額化対象外（複数サイト）',
  B: 'B. 交通費・宿泊費の定額化を承諾',
  C: 'C. 定額化に承諾しない',
}

export const MODE_LABEL: Record<TravelMode, string> = {
  subway: '地下鉄',
  local: '在来線',
  shinkansen: '新幹線',
  limited: '特急',
  airplane: '飛行機',
  taxi: 'タクシー',
  rental: 'レンタカー',
  private_car: '自家用車',
}

export const PAYMENT_WORKFLOW_LABEL: Record<PaymentWorkflowStatus, string> = {
  open: '未処理',
  approved: '承認済',
  returned: '差戻し済',
}

export const BILLING_WORKFLOW_LABEL: Record<BillingWorkflowStatus, string> = {
  draft: '照合済',
  confirmed: '請求確定',
  invoiced: '発行済',
}

export const EVENT_KIND_LABEL: Record<OperationEventKind, string> = {
  approve: '支払承認',
  return: '差戻し',
  resubmit: '再提出反映',
  report_confirm: '報告書確認',
  override: '特例承認',
  confirm_billing: '請求確定',
  issue_invoice: '請求書発行',
  plan_edit: '計画変更',
}

export const LODGING_ARRANGED_LABEL = {
  organization: '組織手配',
  self: 'セルフ手配',
  fixed: '定額組織（セルフ）',
} as const

export const LODGING_TIMING_LABEL = {
  pre: '前泊',
  during: '審査中泊',
  post: '後泊',
} as const

export function formatSignedYen(value: number): string {
  if (value === 0) return '±0円'
  const sign = value > 0 ? '+' : '−'
  return `${sign}${new Intl.NumberFormat('ja-JP').format(Math.abs(value))}円`
}

export function verdictRank(verdict: Verdict): number {
  if (verdict === 'reject') return 0
  if (verdict === 'hold') return 1
  if (verdict === 'review') return 2
  return 3
}
