import { settleBilling } from '@/domain/billing'
import { settleAudit, settleMonthly } from '@/domain/compensation'
import { issueQuote, toAuditPayment, toBillingCase } from '@/domain/documents'
import {
  BILLING_WORKFLOW_LABEL,
  PAYMENT_WORKFLOW_LABEL,
  VERDICT_LABEL,
} from '@/domain/format'
import { quoteRoute, stationName } from '@/domain/route'
import { assertCatalog } from '@/domain/schema'
import {
  APP_TODAY,
  type AuditPlan,
  type AuditorMaster,
  type BillingCase,
  type BillingOpsState,
  type ClaimLeg,
  type OperationEvent,
  type OperationEventKind,
  type OrgMaster,
  type PaymentCase,
  type PaymentOpsState,
  type QuoteDocument,
  type SettledBilling,
  type SettledPayment,
  type TravelMode,
  type Workspace,
} from '@/domain/types'

export type WorkspaceCommand =
  | { type: 'approvePayment'; paymentId: string; actor: string }
  | { type: 'returnPayment'; paymentId: string; note: string; actor: string }
  | { type: 'confirmReport'; paymentId: string; actor: string }
  | {
      type: 'approveShortFlight'
      paymentId: string
      reason: string
      actor: string
    }
  | { type: 'acceptCorrectedClaim'; paymentId: string; actor: string }
  | { type: 'bulkApprovePayments'; actor: string }
  | {
      type: 'confirmBilling'
      billingId: string
      note: string
      actor: string
    }
  | { type: 'issueInvoice'; billingId: string; actor: string }
  | { type: 'bulkConfirmBillings'; actor: string }
  | {
      type: 'updateBillingExpenses'
      billingId: string
      lodgingActualYen: number
      taxiActualYen: number
      actor: string
    }
  | {
      type: 'toggleDayCancelled'
      planId: string
      dayIndex: number
      actor: string
    }
  | {
      type: 'adjustDayManDays'
      planId: string
      dayIndex: number
      delta: number
      actor: string
    }
  | { type: 'reset' }

export interface DerivedCatalog {
  auditors: AuditorMaster[]
  organizations: OrgMaster[]
  plans: AuditPlan[]
  quotes: QuoteDocument[]
  payments: PaymentCase[]
  billings: BillingCase[]
  settledPayments: SettledPayment[]
  settledBillings: SettledBilling[]
}

function mustFind<T extends { id: string }>(list: readonly T[], id: string): T {
  const found = list.find((item) => item.id === id)
  if (!found) throw new Error(id)
  return found
}

export function deriveCatalog(workspace: Workspace): DerivedCatalog {
  const quotes = workspace.plans.flatMap((item) => {
    const org = mustFind(workspace.organizations, item.organizationId)
    const quote = issueQuote(item, org)
    return quote ? [quote] : []
  })
  const payments: PaymentCase[] = [
    ...workspace.claims.map((item) => {
      const auditPlan = mustFind(workspace.plans, item.planId)
      const org = mustFind(workspace.organizations, auditPlan.organizationId)
      const auditor = mustFind(workspace.auditors, item.auditorId)
      return toAuditPayment(auditPlan, org, auditor, item)
    }),
    ...workspace.monthlyPayments,
  ]
  const billings = workspace.plans.flatMap((item) => {
    const org = mustFind(workspace.organizations, item.organizationId)
    const quote = quotes.find((issued) => issued.planId === item.id) ?? null
    const billing = toBillingCase(item, org, quote)
    return billing ? [billing] : []
  })
  assertCatalog(payments, billings, workspace.plans, quotes)
  const settledPayments = payments.map((item) => {
    const ops = workspace.paymentOps[item.id]
    return item.kind === 'audit'
      ? settleAudit(item, ops)
      : settleMonthly(item, ops)
  })
  const settledBillings = billings.map((item) =>
    settleBilling(item, workspace.billingOps[item.id]),
  )
  return {
    auditors: workspace.auditors,
    organizations: workspace.organizations,
    plans: workspace.plans,
    quotes,
    payments,
    billings,
    settledPayments,
    settledBillings,
  }
}

export function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false
  return (
    'auditors' in value &&
    Array.isArray(value.auditors) &&
    'organizations' in value &&
    Array.isArray(value.organizations) &&
    'plans' in value &&
    Array.isArray(value.plans) &&
    'claims' in value &&
    Array.isArray(value.claims) &&
    'monthlyPayments' in value &&
    Array.isArray(value.monthlyPayments) &&
    'paymentOps' in value &&
    typeof value.paymentOps === 'object' &&
    value.paymentOps !== null &&
    'billingOps' in value &&
    typeof value.billingOps === 'object' &&
    value.billingOps !== null &&
    'events' in value &&
    Array.isArray(value.events)
  )
}

function nextEvent(
  workspace: Workspace,
  actor: string,
  targetType: OperationEvent['targetType'],
  targetId: string,
  kind: OperationEventKind,
  message: string,
): OperationEvent {
  const index = workspace.events.length + 1
  const hour = 9 + Math.floor(index / 60)
  const minute = index % 60
  const hh = String(Math.min(hour, 23)).padStart(2, '0')
  const mm = String(minute).padStart(2, '0')
  return {
    id: `ev-${index}`,
    at: `${APP_TODAY}T${hh}:${mm}:00`,
    actor: actor.trim() || '管理部門',
    targetType,
    targetId,
    kind,
    message,
  }
}

function standardLegs(fromId: string, toId: string): ClaimLeg[] {
  const route = quoteRoute(fromId, toId)
  if (!route.found || route.roundTripFare === 0) return []
  const hasAir = route.airplaneKm > 0
  const express = route.legs.some(
    (leg) => leg.mode === 'shinkansen' || leg.mode === 'limited',
  )
  const mode: TravelMode = hasAir
    ? 'airplane'
    : express
      ? 'shinkansen'
      : 'local'
  return [
    {
      mode,
      from: stationName(fromId),
      to: stationName(toId),
      km: hasAir ? route.airplaneKm : route.oneWayKm,
      fareYen: route.roundTripFare,
      seat: mode === 'shinkansen' ? 'ordinary' : 'none',
      ticketKind: route.roundTripDiscount ? 'round' : 'normal',
      receipt: hasAir,
      pointsYen: 0,
      approved: false,
      reason: '',
      jClassMargin: false,
      rentalReady: false,
    },
  ]
}

function updatePaymentOps(
  workspace: Workspace,
  paymentId: string,
  ops: PaymentOpsState,
): Record<string, PaymentOpsState> {
  return { ...workspace.paymentOps, [paymentId]: ops }
}

function updateBillingOps(
  workspace: Workspace,
  billingId: string,
  ops: BillingOpsState,
): Record<string, BillingOpsState> {
  return { ...workspace.billingOps, [billingId]: ops }
}

export function applyWorkspaceCommand(
  workspace: Workspace,
  command: WorkspaceCommand,
  createInitial: () => Workspace,
): Workspace {
  if (command.type === 'reset') return createInitial()

  const derived = deriveCatalog(workspace)

  if (command.type === 'approvePayment') {
    const settled = derived.settledPayments.find(
      (item) => item.id === command.paymentId,
    )
    if (!settled || !settled.payableNow) return workspace
    const nextOps = updatePaymentOps(workspace, settled.id, {
      status: 'approved',
      approvedOn: APP_TODAY,
      returnNote: null,
    })
    return {
      ...workspace,
      paymentOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'payment',
          settled.id,
          'approve',
          `${settled.code} を承認し、支払提案 ${settled.netYen.toLocaleString('ja-JP')}円で確定した。`,
        ),
      ],
    }
  }

  if (command.type === 'returnPayment') {
    const settled = derived.settledPayments.find(
      (item) => item.id === command.paymentId,
    )
    if (!settled) return workspace
    const note = command.note.trim() || settled.returnDraft
    const nextOps = updatePaymentOps(workspace, settled.id, {
      status: 'returned',
      approvedOn: null,
      returnNote: note,
    })
    return {
      ...workspace,
      paymentOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'payment',
          settled.id,
          'return',
          `${settled.code} を審査員へ差し戻した。`,
        ),
      ],
    }
  }

  if (command.type === 'confirmReport') {
    const claim = workspace.claims.find(
      (item) => item.paymentId === command.paymentId,
    )
    if (!claim) return workspace
    const plans = workspace.plans.map((plan) => {
      if (plan.id !== claim.planId) return plan
      if (plan.reportSubmittedBy.includes(claim.auditorId)) return plan
      return {
        ...plan,
        reportSubmittedBy: [...plan.reportSubmittedBy, claim.auditorId],
      }
    })
    return {
      ...workspace,
      plans,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'payment',
          claim.paymentId,
          'report_confirm',
          '審査報告書類の提出を確認済みにした（AA405 3.1(3) 承認要件を充足）。',
        ),
      ],
    }
  }

  if (command.type === 'approveShortFlight') {
    const claim = workspace.claims.find(
      (item) => item.paymentId === command.paymentId,
    )
    if (!claim) return workspace
    const reason =
      command.reason.trim() || '移動時間・費用面から合理的とセンター事前了承'
    const claims = workspace.claims.map((item) => {
      if (item.paymentId !== command.paymentId) return item
      return {
        ...item,
        legs: item.legs.map((leg) =>
          leg.mode === 'airplane' && leg.km < 700
            ? { ...leg, approved: true, reason }
            : leg,
        ),
      }
    })
    const nextOps = updatePaymentOps(workspace, claim.paymentId, {
      status: 'open',
      approvedOn: null,
      returnNote: null,
    })
    return {
      ...workspace,
      claims,
      paymentOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'payment',
          claim.paymentId,
          'override',
          `700km 未満航空機の事前了承を反映した（理由: ${reason}）。`,
        ),
      ],
    }
  }

  if (command.type === 'acceptCorrectedClaim') {
    const claim = workspace.claims.find(
      (item) => item.paymentId === command.paymentId,
    )
    if (!claim) return workspace
    const plan = workspace.plans.find((item) => item.id === claim.planId)
    const org = plan
      ? workspace.organizations.find((item) => item.id === plan.organizationId)
      : undefined
    const auditor = workspace.auditors.find(
      (item) => item.id === claim.auditorId,
    )
    if (!plan || !org || !auditor) return workspace
    const settled = derived.settledPayments.find(
      (item) => item.id === claim.paymentId,
    )
    const claims = workspace.claims.map((item) => {
      if (item.paymentId !== claim.paymentId) return item
      return {
        ...item,
        claimedCompensationYen: null,
        lunchYen: 0,
        legs: plan.onsite
          ? standardLegs(auditor.homeStationId, org.stationId)
          : [],
        nights: settled?.stayRuleAllowed ? item.nights : [],
      }
    })
    const nextOps = updatePaymentOps(workspace, claim.paymentId, {
      status: 'open',
      approvedOn: null,
      returnNote: null,
    })
    return {
      ...workspace,
      claims,
      paymentOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'payment',
          claim.paymentId,
          'resubmit',
          '審査員から規程どおりに訂正された再提出請求を受領し、再照合した。',
        ),
      ],
    }
  }

  if (command.type === 'bulkApprovePayments') {
    const targets = derived.settledPayments.filter(
      (item) => item.workflow === 'open' && item.verdict === 'match',
    )
    if (targets.length === 0) return workspace
    let paymentOps = { ...workspace.paymentOps }
    let events = [...workspace.events]
    for (const item of targets) {
      paymentOps = {
        ...paymentOps,
        [item.id]: {
          status: 'approved',
          approvedOn: APP_TODAY,
          returnNote: null,
        },
      }
      events = [
        ...events,
        nextEvent(
          { ...workspace, events },
          command.actor,
          'payment',
          item.id,
          'approve',
          `${item.code} を一括承認で支払確定した（${item.netYen.toLocaleString('ja-JP')}円）。`,
        ),
      ]
    }
    return { ...workspace, paymentOps, events }
  }

  if (command.type === 'confirmBilling') {
    const settled = derived.settledBillings.find(
      (item) => item.id === command.billingId,
    )
    if (!settled || settled.verdict === 'reject') return workspace
    const note = command.note.trim() || null
    const nextOps = updateBillingOps(workspace, settled.id, {
      status: 'confirmed',
      confirmedOn: APP_TODAY,
      invoicedOn: null,
      note,
    })
    return {
      ...workspace,
      billingOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'billing',
          settled.id,
          'confirm_billing',
          `${settled.code} を税込 ${settled.totalYen.toLocaleString('ja-JP')}円で請求確定した${note ? `（${note}）` : ''}。`,
        ),
      ],
    }
  }

  if (command.type === 'issueInvoice') {
    const settled = derived.settledBillings.find(
      (item) => item.id === command.billingId,
    )
    if (!settled || settled.verdict === 'reject') return workspace
    const current = workspace.billingOps[settled.id]
    const nextOps = updateBillingOps(workspace, settled.id, {
      status: 'invoiced',
      confirmedOn: current?.confirmedOn ?? APP_TODAY,
      invoicedOn: APP_TODAY,
      note: current?.note ?? null,
    })
    return {
      ...workspace,
      billingOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'billing',
          settled.id,
          'issue_invoice',
          `${settled.code} の請求書を発行済みにした（税込 ${settled.totalYen.toLocaleString('ja-JP')}円）。`,
        ),
      ],
    }
  }

  if (command.type === 'bulkConfirmBillings') {
    const targets = derived.settledBillings.filter(
      (item) => item.workflow === 'draft' && item.verdict === 'match',
    )
    if (targets.length === 0) return workspace
    let billingOps = { ...workspace.billingOps }
    let events = [...workspace.events]
    for (const item of targets) {
      billingOps = {
        ...billingOps,
        [item.id]: {
          status: 'confirmed',
          confirmedOn: APP_TODAY,
          invoicedOn: null,
          note: '一括確定（規程一致）',
        },
      }
      events = [
        ...events,
        nextEvent(
          { ...workspace, events },
          command.actor,
          'billing',
          item.id,
          'confirm_billing',
          `${item.code} を一括確定した（税込 ${item.totalYen.toLocaleString('ja-JP')}円）。`,
        ),
      ]
    }
    return { ...workspace, billingOps, events }
  }

  if (command.type === 'updateBillingExpenses') {
    const plan = workspace.plans.find(
      (item) => item.billingId === command.billingId,
    )
    if (!plan) return workspace
    const lodgingActualYen = Math.max(0, Math.round(command.lodgingActualYen))
    const taxiActualYen = Math.max(0, Math.round(command.taxiActualYen))
    const plans = workspace.plans.map((item) =>
      item.id === plan.id ? { ...item, lodgingActualYen, taxiActualYen } : item,
    )
    const nextOps = updateBillingOps(workspace, command.billingId, {
      status: 'draft',
      confirmedOn: null,
      invoicedOn: null,
      note: null,
    })
    return {
      ...workspace,
      plans,
      billingOps: nextOps,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'billing',
          command.billingId,
          'plan_edit',
          `実費を更新した（宿泊 ${lodgingActualYen.toLocaleString('ja-JP')}円 / タクシー ${taxiActualYen.toLocaleString('ja-JP')}円）。`,
        ),
      ],
    }
  }

  if (command.type === 'toggleDayCancelled') {
    const plan = workspace.plans.find((item) => item.id === command.planId)
    const targetDay = plan?.days[command.dayIndex]
    if (!plan || !targetDay) return workspace
    const nextCancelled = !targetDay.cancelled
    const plans = workspace.plans.map((item) => {
      if (item.id !== plan.id) return item
      return {
        ...item,
        days: item.days.map((day, idx) =>
          idx === command.dayIndex ? { ...day, cancelled: nextCancelled } : day,
        ),
      }
    })
    return {
      ...workspace,
      plans,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'plan',
          plan.id,
          'plan_edit',
          `${targetDay.date} の日程を${nextCancelled ? '当日中止（報酬半額）' : '通常実施'}へ変更し、連動する支払を再計算した。`,
        ),
      ],
    }
  }

  if (command.type === 'adjustDayManDays') {
    const plan = workspace.plans.find((item) => item.id === command.planId)
    const targetDay = plan?.days[command.dayIndex]
    if (!plan || !targetDay || targetDay.offEffort) return workspace
    const nextManDays = Math.max(
      0.5,
      Math.min(2, Math.round((targetDay.manDays + command.delta) * 2) / 2),
    )
    if (nextManDays === targetDay.manDays) return workspace
    const plans = workspace.plans.map((item) => {
      if (item.id !== plan.id) return item
      return {
        ...item,
        days: item.days.map((day, idx) =>
          idx === command.dayIndex ? { ...day, manDays: nextManDays } : day,
        ),
      }
    })
    return {
      ...workspace,
      plans,
      events: [
        ...workspace.events,
        nextEvent(
          workspace,
          command.actor,
          'plan',
          plan.id,
          'plan_edit',
          `${targetDay.date} の工数を ${targetDay.manDays} 人日から ${nextManDays} 人日へ変更し、支払・請求案を再計算した。`,
        ),
      ],
    }
  }

  return workspace
}

function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value)
  if (/[",\r\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`
  return text
}

export function buildPaymentsCsv(payments: readonly SettledPayment[]): string {
  const header = [
    '支払番号',
    '区分',
    '審査員',
    '組織・対象',
    '照合判定',
    '業務状態',
    '法人個人',
    'インボイス',
    '報酬規程額',
    '消費税・経過措置',
    '源泉徴収',
    '交通費採用',
    '宿泊費採用',
    '振込予定額',
    '承認日',
    '支払期日',
  ]
  const rows = payments.map((item) => [
    item.code,
    item.kind === 'monthly' ? '月次加算' : '審査報酬',
    item.title,
    item.subtitle,
    VERDICT_LABEL[item.verdict],
    PAYMENT_WORKFLOW_LABEL[item.workflow],
    item.entity === 'individual' ? '個人' : '法人',
    item.qualifiedInvoice ? '登録事業者' : '免税(経過措置)',
    item.expectedCompensationYen,
    item.adjustmentYen,
    item.withholdingYen,
    item.travelPayableYen,
    item.lodgingPayableYen,
    item.netYen,
    item.approvedOn ?? '',
    item.dueOn ?? '',
  ])
  return (
    '\uFEFF' +
    [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  )
}

export function buildBillingsCsv(billings: readonly SettledBilling[]): string {
  const header = [
    '請求番号',
    'QSC番号',
    '受審組織',
    '区分',
    '照合判定',
    '業務状態',
    '起点駅',
    '見積工数',
    '実績工数',
    '税抜合計',
    '消費税',
    '税込合計',
    '確定日',
    '発行日',
    '備考',
  ]
  const rows = billings.map((item) => [
    item.code,
    item.qscRef,
    item.title,
    item.subtitle,
    VERDICT_LABEL[item.verdict],
    BILLING_WORKFLOW_LABEL[item.workflow],
    item.originName,
    item.manDay.quoted ?? '',
    item.manDay.actual,
    item.subtotalYen,
    item.taxYen,
    item.totalYen,
    item.confirmedOn ?? '',
    item.invoicedOn ?? '',
    item.note ?? '',
  ])
  return (
    '\uFEFF' +
    [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  )
}
