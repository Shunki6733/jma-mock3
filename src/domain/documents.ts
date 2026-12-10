import { settleBilling } from '@/domain/billing'
import { compensationTotal } from '@/domain/compensation'
import { quoteRoute, stationName } from '@/domain/route'
import type {
  AuditPayment,
  AuditPlan,
  AuditorMaster,
  BillingCase,
  ExpenseClaim,
  OrgMaster,
  PayRole,
  QuoteDocument,
  ScheduleEntry,
} from '@/domain/types'

const EMPTY_CERTS: BillingCase['certificates'] = {
  ja: 0,
  jaEn: 0,
  fsscJaEn: 0,
  copy: 0,
  sub: 0,
}

export function emptyCerts(): BillingCase['certificates'] {
  return { ...EMPTY_CERTS }
}

export function teamHeadcount(plan: AuditPlan): number {
  return new Set(plan.days.map((day) => day.auditorId)).size
}

export function stageManDays(plan: AuditPlan): number {
  if (plan.instructedTeamManDays !== null) return plan.instructedTeamManDays
  return plan.days
    .filter((day) => !day.offEffort)
    .reduce((sum, day) => sum + day.manDays, 0)
}

export function travelHeadcount(plan: AuditPlan): number {
  if (!plan.onsite) return 0
  return new Set(
    plan.days.filter((day) => !day.offEffort).map((day) => day.auditorId),
  ).size
}

export function personalEffort(
  plan: AuditPlan,
  auditorId: string,
): { manDays: number; cancelled: number; role: PayRole; start: string } {
  const rows = plan.days.filter((day) => day.auditorId === auditorId)
  const first = rows[0]
  if (!first) throw new Error(`日程に ${auditorId} がいない`)
  const effort = rows
    .filter((day) => !day.offEffort)
    .toSorted(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.start.localeCompare(right.start),
    )
  const opening = effort[0] ?? first
  return {
    manDays: effort.reduce((sum, day) => sum + day.manDays, 0),
    cancelled: effort
      .filter((day) => day.cancelled)
      .reduce((sum, day) => sum + day.manDays, 0),
    role: opening.role,
    start: opening.start,
  }
}

export function billingInput(
  plan: AuditPlan,
  org: OrgMaster,
  options: {
    id: string
    code: string
    manDays: number
    quotedManDays: number | null
    quotedLines: BillingCase['quotedLines']
    planChange: AuditPlan['planChange']
  },
): BillingCase {
  return {
    id: options.id,
    code: options.code,
    organizationName: org.name,
    qscRef: org.qscRef,
    mode: org.fixedFee === 'B' ? 'fixed' : 'quote',
    prefecture: org.prefecture,
    stationId: org.stationId,
    siteWalkKm: org.siteWalkKm,
    employees: org.employees,
    alreadyHasOtherMs: org.alreadyHasOtherMs,
    standards: plan.standards,
    sites: org.siteCount,
    stage: plan.billingStage,
    manDays: options.manDays,
    quotedManDays: options.quotedManDays,
    headcount: travelHeadcount(plan),
    nights: plan.nights,
    singleSiteFixed: org.fixedFee === 'B',
    lodgingActualYen: plan.lodgingActualYen,
    taxiActualYen: plan.taxiActualYen,
    decisionDate: plan.decisionDate,
    auditStart: plan.auditStart,
    planChange: options.planChange,
    certificates: plan.certificates,
    maintenanceStandards: plan.maintenanceStandards,
    quotedLines: options.quotedLines,
  }
}

export function issueQuote(
  plan: AuditPlan,
  org: OrgMaster,
): QuoteDocument | null {
  if (
    plan.quoteId === null ||
    plan.quoteCode === null ||
    plan.quotedManDays === null
  ) {
    return null
  }
  const preview = settleBilling(
    billingInput(plan, org, {
      id: plan.quoteId,
      code: plan.quoteCode,
      manDays: plan.quotedManDays,
      quotedManDays: plan.quotedManDays,
      quotedLines: null,
      planChange: null,
    }),
  )
  return {
    id: plan.quoteId,
    code: plan.quoteCode,
    organizationId: org.id,
    planId: plan.id,
    issuedOn: plan.decisionDate,
    stage: plan.billingStage,
    manDays: plan.quotedManDays,
    headcount: travelHeadcount(plan),
    nights: plan.nights,
    lines: preview.lines,
    subtotalYen: preview.subtotalYen,
    taxYen: preview.taxYen,
    totalYen: preview.totalYen,
  }
}

export function toAuditPayment(
  plan: AuditPlan,
  org: OrgMaster,
  auditor: AuditorMaster,
  claim: ExpenseClaim,
): AuditPayment {
  const effort = personalEffort(plan, auditor.id)
  const draft: AuditPayment = {
    kind: 'audit',
    id: claim.paymentId,
    code: claim.code,
    auditorName: auditor.name,
    homeStationId: auditor.homeStationId,
    organizationName: org.name,
    orgStationId: org.stationId,
    receivedOn: claim.receivedOn,
    approvedOn: claim.approvedOn,
    entity: auditor.entity,
    qualifiedInvoice: auditor.qualifiedInvoice,
    role: effort.role,
    memberRateDespiteLeader: plan.memberRateAuditorIds.includes(auditor.id),
    pairedEvaluator: plan.pairedEvaluatorIds.includes(auditor.id),
    standards: plan.standards,
    manDays: effort.manDays,
    cancelledManDays: effort.cancelled,
    teamHeadcount: teamHeadcount(plan),
    stage: plan.stage,
    initialAudit: plan.initialAudit,
    largeManDays: stageManDays(plan),
    siteLeader: plan.siteLeaderAuditorId === auditor.id,
    fullRemote: !plan.onsite,
    accreditation: plan.accreditation,
    report: effort.role === 'leader' ? plan.report : null,
    reportSubmitted: plan.reportSubmittedBy.includes(auditor.id),
    auditStart: effort.start,
    onsite: plan.onsite,
    taxiAllowanceYen: plan.taxiAllowanceYen,
    legs: claim.legs,
    nights: claim.nights,
    lunchYen: claim.lunchYen,
    claimedCompensationYen: 0,
  }
  return {
    ...draft,
    claimedCompensationYen:
      claim.claimedCompensationYen ?? compensationTotal(draft),
  }
}

export function toBillingCase(
  plan: AuditPlan,
  org: OrgMaster,
  quote: QuoteDocument | null,
): BillingCase | null {
  if (plan.billingId === null || plan.billingCode === null) return null
  return billingInput(plan, org, {
    id: plan.billingId,
    code: plan.billingCode,
    manDays: stageManDays(plan),
    quotedManDays: quote?.manDays ?? null,
    quotedLines: quote?.lines ?? null,
    planChange: plan.planChange,
  })
}

export function instructionText(plan: AuditPlan): string {
  const place = plan.onsite
    ? '現地審査。'
    : 'フルリモート。交通費と宿泊費は発生しない。'
  const stay =
    plan.lodgingArrangedBy === 'organization'
      ? '宿泊は組織が手配する。朝食は対象外。'
      : plan.lodgingArrangedBy === 'fixed'
        ? '定額組織。宿泊は審査員が手配し、領収書の実費を支払う。組織への請求は1泊6,800円。'
        : '宿泊が必要ならセルフ手配とし、領収書を添付する。'
  const taxi =
    plan.taxiAllowanceYen > 0
      ? `駅から組織までのタクシーは${plan.taxiAllowanceYen.toLocaleString('ja-JP')}円まで指示書で認める。`
      : 'タクシーは指示書の範囲外。使う場合は理由を請求書に書く。'
  return `${place}${stay}${taxi}`
}

export function scheduleRows(
  plan: AuditPlan,
  auditors: readonly AuditorMaster[],
): Array<ScheduleEntry & { auditorName: string }> {
  return plan.days
    .toSorted(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.auditorId.localeCompare(right.auditorId),
    )
    .map((day) => ({
      ...day,
      auditorName:
        auditors.find((auditor) => auditor.id === day.auditorId)?.name ??
        day.auditorId,
    }))
}

export function planRoutes(
  plan: AuditPlan,
  org: OrgMaster,
  auditors: readonly AuditorMaster[],
) {
  if (!plan.onsite) return []
  const ids = [...new Set(plan.days.map((day) => day.auditorId))]
  return ids.map((id) => {
    const auditor = auditors.find((item) => item.id === id)
    const route = quoteRoute(auditor?.homeStationId ?? '', org.stationId)
    return {
      auditorId: id,
      auditorName: auditor?.name ?? id,
      from: stationName(auditor?.homeStationId ?? ''),
      to: stationName(org.stationId),
      found: route.found,
      minutes: route.oneWayMinutes,
      km: route.oneWayKm,
      roundTripFare: route.roundTripFare,
      discount: route.roundTripDiscount,
    }
  })
}
