import { match } from 'ts-pattern'

import { daysBetween } from '@/domain/dates'
import {
  originStationId,
  quoteRoute,
  ROUTE_RULES,
  stationName,
} from '@/domain/route'
import type {
  BillingCase,
  BillingOpsState,
  BillingStage,
  Finding,
  MoneyLine,
  SettledBilling,
  StandardCode,
  Verdict,
} from '@/domain/types'

const AUDIT_RATE = 160000
const APPLICATION = 70000
const EXPENSE = 100000
const SPECIAL_EXPENSE = 200000
const MAINTENANCE = 40000
const RENEWAL_PROCEDURE = 20000
const FSSC_FOUNDATION = 50000
const JFSM = 25000
const CERT_JA = 50000
const CERT_JA_EN = 100000
const CERT_FSSC = 50000
const CERT_COPY = 3000
const CERT_SUB = 6000
const FSSC_STAGE1 = 100000
const FSSC_LATER = 180000

const FOOD = new Set<StandardCode>(['FSMS', 'FSSC', 'JFS-C'])

const STAGE1_FOOD: Record<string, number> = {
  fsms: 100000,
  fsms_fssc: 200000,
  jfsc: 100000,
  fssc: 200000,
  fssc_jfsc: 300000,
}

const LATER_FOOD: Record<string, number> = {
  fsms: 100000,
  fsms_fssc: 280000,
  jfsc: 100000,
  fssc: 280000,
  fssc_jfsc: 380000,
}

export function registrationBasic(employees: number): number | null {
  if (employees >= 8000) return null
  if (employees >= 4000) return 450000
  if (employees >= 2000) return 400000
  if (employees >= 1000) return 300000
  if (employees >= 500) return 200000
  if (employees >= 100) return 100000
  return 50000
}

function foodKey(standards: readonly StandardCode[]): string {
  const set = new Set(standards)
  const fssc = set.has('FSSC')
  const fsms = set.has('FSMS')
  const jfsc = set.has('JFS-C')
  if (fssc && jfsc) return 'fssc_jfsc'
  if (fsms && fssc) return 'fsms_fssc'
  if (fssc) return 'fssc'
  if (jfsc) return 'jfsc'
  return 'fsms'
}

function isFoodOnly(standards: readonly StandardCode[]): boolean {
  return standards.length > 0 && standards.every((item) => FOOD.has(item))
}

export function expenseAmount(
  stage: BillingStage,
  standards: readonly StandardCode[],
  sites: number,
): { amount: number; label: string; clause: string } {
  const unique = [...new Set(standards)]
  if (stage === 'special') {
    return {
      amount: SPECIAL_EXPENSE * unique.length,
      label: '特別審査諸経費',
      clause: 'AA402 II(4)',
    }
  }
  if (isFoodOnly(unique)) {
    const table = stage === 'initial_stage1' ? STAGE1_FOOD : LATER_FOOD
    return {
      amount: table[foodKey(unique)] ?? EXPENSE,
      label: '食品認証の審査諸経費',
      clause: 'AA402 参考表',
    }
  }
  let amount = EXPENSE * unique.length
  if (unique.includes('FSSC')) {
    const perSite = stage === 'initial_stage1' ? FSSC_STAGE1 : FSSC_LATER
    amount += perSite * sites
  }
  return { amount, label: '審査諸経費', clause: 'AA402 I(4) / II' }
}

export function scheduleFee(input: {
  kind: 'change' | 'cancel'
  auditStart: string
  eventOn: string
  auditFee: number
  forceMajeure: boolean
  travelStartedYen: number
}): { rate: number; amount: number; note: string } {
  const daysBefore = daysBetween(input.eventOn, input.auditStart)
  if (input.kind === 'cancel') {
    if (daysBefore >= 45) {
      return { rate: 0, amount: 0, note: '開始 45 日前まで。手数料なし' }
    }
    return {
      rate: 1,
      amount: input.auditFee,
      note: '開始 44 日前以降。審査料の 100%',
    }
  }
  if (input.forceMajeure) {
    return { rate: 0, amount: 0, note: '悪天候・感染症などの不可抗力。対象外' }
  }
  if (daysBefore >= 14) {
    return { rate: 0, amount: 0, note: '開始 2 週間前まで。手数料なし' }
  }
  if (daysBefore >= 2) {
    return {
      rate: 0.5,
      amount: Math.round(input.auditFee * 0.5),
      note: '2 週間前から 2 日前。審査料の 50%',
    }
  }
  return {
    rate: 1,
    amount: input.auditFee + input.travelStartedYen,
    note: '前日または当日。審査料の 100% と、移動開始後の実費',
  }
}

function finding(
  code: string,
  severity: Finding['severity'],
  clause: string,
  message: string,
): Finding {
  return { code, severity, clause, message }
}

function stageLabel(stage: BillingStage): string {
  return match(stage)
    .with('initial_stage1', () => '初回・第1段階')
    .with('initial_stage2', () => '初回・第2段階')
    .with('surveillance', () => 'サーベイランス')
    .with('renewal', () => '更新')
    .with('special', () => '特別審査')
    .exhaustive()
}

function billingNextAction(
  verdict: Verdict,
  workflow: BillingOpsState['status'],
  delta: number | null,
): string {
  if (workflow === 'invoiced') return '請求書発行済'
  if (workflow === 'confirmed') return '確定済・請求書発行待ち'
  if (verdict === 'reject') return '経路・条件のエラーを解消'
  if (verdict === 'review') {
    if (delta !== null && delta !== 0) {
      return `工数差（${delta > 0 ? '+' : ''}${delta}人日）の合意を確認して確定`
    }
    return '見積との差分を確認して請求確定'
  }
  return '照合一致・請求確定可'
}

export function settleBilling(
  input: BillingCase,
  ops?: BillingOpsState,
): SettledBilling {
  const findings: Finding[] = []
  const lines: MoneyLine[] = []
  const unique = [...new Set(input.standards)]
  const auditFee = AUDIT_RATE * input.manDays
  const cancelled = input.planChange?.kind === 'cancel'
  const penalty = input.planChange
    ? scheduleFee({
        kind: input.planChange.kind,
        auditStart: input.auditStart,
        eventOn: input.planChange.eventOn,
        auditFee,
        forceMajeure: input.planChange.forceMajeure,
        travelStartedYen: input.planChange.travelStartedYen,
      })
    : null

  if (input.stage === 'initial_stage1') {
    lines.push({
      code: 'application',
      label: '審査登録申請料',
      clause: 'AA402 I(1)',
      amount: APPLICATION,
      note: '初回',
    })
    if (input.alreadyHasOtherMs) {
      findings.push(
        finding(
          'basic-waived',
          'info',
          'AA402 I(2)',
          '既契約のマネジメントシステムがあるため、審査登録基本料は請求しない。',
        ),
      )
    } else {
      const basic = registrationBasic(input.employees)
      if (basic === null) {
        findings.push(
          finding(
            'basic-quote',
            'warn',
            'AA402 I(2)',
            `対象従業員 ${input.employees.toLocaleString('ja-JP')} 人は 8,000 人以上。審査登録基本料は別途見積。`,
          ),
        )
      } else {
        lines.push({
          code: 'basic',
          label: '審査登録基本料',
          clause: 'AA402 I(2)',
          amount: basic,
          note: `対象従業員 ${input.employees.toLocaleString('ja-JP')} 人`,
        })
      }
    }
  }

  if (!cancelled) {
    lines.push({
      code: 'audit',
      label: '審査料',
      clause: 'AA402 I(4) / II',
      amount: auditFee,
      note: `${input.manDays} 人日 × ${AUDIT_RATE.toLocaleString('ja-JP')}円`,
    })
    const expense = expenseAmount(input.stage, unique, input.sites)
    lines.push({
      code: 'expense',
      label: expense.label,
      clause: expense.clause,
      amount: expense.amount,
      note: unique.join('・'),
    })
  }

  const origin = originStationId(input.prefecture)
  const route = quoteRoute(origin, input.stationId)
  if (!route.found) {
    findings.push(
      finding(
        'no-route',
        'block',
        'AA402 III(2)',
        `${stationName(origin)} から ${stationName(input.stationId)} の経路を算出できない。`,
      ),
    )
  }
  const travel = route.found ? route.roundTripFare * input.headcount : 0
  if (!cancelled && travel > 0) {
    lines.push({
      code: 'travel',
      label: '交通費',
      clause: 'AA402 III(2)',
      amount: travel,
      note: `${stationName(origin)} → ${stationName(input.stationId)} × ${input.headcount} 人${route.roundTripDiscount ? '。往復割引あり' : ''}`,
    })
  }
  if (!cancelled && input.siteWalkKm >= ROUTE_RULES.walkKmForTaxi) {
    if (input.taxiActualYen <= 0) {
      findings.push(
        finding(
          'taxi-missing',
          'warn',
          'AA402 III(2)',
          `駅から組織まで ${input.siteWalkKm}km。徒歩 15 分（約 1.2km）以上はタクシー実費だが、金額が未入力。`,
        ),
      )
    } else {
      lines.push({
        code: 'taxi',
        label: 'タクシー',
        clause: 'AA402 III(2)',
        amount: input.taxiActualYen,
        note: `徒歩相当 ${input.siteWalkKm}km`,
      })
    }
  }
  const needsLodging = route.oneWayKm >= ROUTE_RULES.lodgingDistanceKm
  if (!cancelled && needsLodging && input.nights > 0) {
    const lodging = input.singleSiteFixed
      ? ROUTE_RULES.fixedLodgingYen * input.nights * input.headcount
      : input.lodgingActualYen
    lines.push({
      code: 'lodging',
      label: input.singleSiteFixed ? '宿泊費（定額）' : '宿泊費（実費）',
      clause: input.singleSiteFixed ? 'AA402 III(4)' : 'AA402 III(3)',
      amount: lodging,
      note: input.singleSiteFixed
        ? `1人1泊 ${ROUTE_RULES.fixedLodgingYen.toLocaleString('ja-JP')}円 × ${input.nights} 泊 × ${input.headcount} 人`
        : `起点から ${route.oneWayKm}km`,
    })
  } else if (!cancelled && !needsLodging) {
    findings.push(
      finding(
        'no-lodging',
        'info',
        'AA402 III(3)',
        `起点から最寄り駅まで ${route.oneWayKm}km。50km 未満のため宿泊費は請求しない。`,
      ),
    )
  }

  if (input.stage === 'renewal') {
    lines.push({
      code: 'renewal',
      label: '更新審査手続料',
      clause: 'AA402 II(3)',
      amount: RENEWAL_PROCEDURE * unique.length,
      note: `${unique.length} 規格`,
    })
  }
  if (input.maintenanceStandards > 0) {
    lines.push({
      code: 'maintenance',
      label: '登録維持料',
      clause: 'AA402 II(1)',
      amount: MAINTENANCE * input.maintenanceStandards,
      note: `${input.maintenanceStandards} 規格`,
    })
  }
  if (unique.includes('FSSC')) {
    lines.push({
      code: 'fssc-foundation',
      label: 'FSSC 財団登録料',
      clause: 'AA402 I(9)',
      amount: FSSC_FOUNDATION * input.sites,
      note: `${input.sites} サイト`,
    })
  }
  if (unique.includes('JFS-C')) {
    lines.push({
      code: 'jfsm',
      label: 'JFSM 登録料',
      clause: 'AA402 I(10)',
      amount: JFSM * input.sites,
      note: `${input.sites} サイト`,
    })
  }
  const certs: Array<[number, string, string, number]> = [
    [input.certificates.ja, '和文登録証', 'AA402 I(5)', CERT_JA],
    [input.certificates.jaEn, '和文・英文登録証', 'AA402 I(5)', CERT_JA_EN],
    [
      input.certificates.fsscJaEn,
      'FSSC 和文・英文登録証',
      'AA402 I(5)',
      CERT_FSSC,
    ],
    [input.certificates.copy, '登録証複写', 'AA402 I(7)', CERT_COPY],
    [input.certificates.sub, '副登録証', 'AA402 I(8)', CERT_SUB],
  ]
  for (const [count, label, clause, unit] of certs) {
    if (count > 0) {
      lines.push({
        code: label,
        label,
        clause,
        amount: unit * count,
        note: `${count} 通`,
      })
    }
  }
  if (penalty && penalty.amount > 0) {
    lines.push({
      code: 'penalty',
      label: input.planChange?.kind === 'cancel' ? '中止手数料' : '変更手数料',
      clause: 'AA402 IV',
      amount: penalty.amount,
      note: penalty.note,
    })
  }

  const feeDelta =
    input.quotedManDays === null
      ? null
      : (input.manDays - input.quotedManDays) * AUDIT_RATE
  const aligned =
    input.mode === 'fixed' ||
    (input.quotedManDays !== null && input.quotedManDays === input.manDays)
  if (input.mode === 'fixed') {
    findings.push(
      finding(
        'qsc',
        'info',
        'AA402 III(4)',
        `見積不要の定額組織。${input.qscRef} の契約・審査データから請求明細を生成した。`,
      ),
    )
  } else if (input.quotedManDays === null) {
    findings.push(
      finding(
        'quote-missing',
        'warn',
        'AA402 注3',
        '基本計画書（見積）の工数がないため、実績との突合ができない。',
      ),
    )
  } else if (input.quotedManDays !== input.manDays) {
    findings.push(
      finding(
        'manday-gap',
        'warn',
        'AA402 I(4)',
        `基本計画書 ${input.quotedManDays} 人日に対し実績 ${input.manDays} 人日。差額 ${(input.manDays - input.quotedManDays).toLocaleString('ja-JP')} 人日、審査料 ${(feeDelta ?? 0).toLocaleString('ja-JP')}円。請求案は実績工数。`,
      ),
    )
  } else {
    findings.push(
      finding(
        'manday-ok',
        'info',
        'AA402 I(4)',
        `基本計画書の ${input.quotedManDays} 人日と実績が一致。`,
      ),
    )
  }
  findings.push(
    finding(
      'origin',
      'info',
      'AA402 III(1)',
      `主幹事業所は${input.prefecture}。交通費・宿泊費の起点は${stationName(origin)}。判定日 ${input.decisionDate} 12:00 出発のきっぷ料金。`,
    ),
  )
  if (input.quotedLines) {
    for (const quoted of input.quotedLines) {
      const actual = lines.find((item) => item.code === quoted.code)
      if (!actual) {
        findings.push(
          finding(
            'quote-line',
            'warn',
            'AA402',
            `見積の${quoted.label} ${quoted.amount.toLocaleString('ja-JP')}円は、実績の請求案にない。`,
          ),
        )
        continue
      }
      if (actual.amount !== quoted.amount) {
        findings.push(
          finding(
            'quote-line',
            'warn',
            'AA402',
            `見積の${quoted.label} ${quoted.amount.toLocaleString('ja-JP')}円に対し、実績では ${actual.amount.toLocaleString('ja-JP')}円。`,
          ),
        )
      }
    }
    for (const actual of lines) {
      if (!input.quotedLines.some((item) => item.code === actual.code)) {
        findings.push(
          finding(
            'quote-line',
            'warn',
            'AA402',
            `${actual.label} ${actual.amount.toLocaleString('ja-JP')}円は見積書にない。`,
          ),
        )
      }
    }
  }

  const subtotalYen = lines.reduce((sum, item) => sum + item.amount, 0)
  const taxYen = Math.floor(subtotalYen * 0.1)
  const quotedSubtotal = input.quotedLines
    ? input.quotedLines.reduce((sum, item) => sum + item.amount, 0)
    : null
  const quotedTotalYen =
    quotedSubtotal === null
      ? null
      : quotedSubtotal + Math.floor(quotedSubtotal * 0.1)
  const rank = { block: 0, warn: 1, info: 2 }
  const ordered = findings.toSorted(
    (left, right) => rank[left.severity] - rank[right.severity],
  )
  const verdict: Verdict = ordered.some((item) => item.severity === 'block')
    ? 'reject'
    : ordered.some((item) => item.severity === 'warn')
      ? 'review'
      : 'match'
  const workflow: BillingOpsState['status'] = ops?.status ?? 'draft'
  const delta =
    input.quotedManDays === null ? null : input.manDays - input.quotedManDays
  return {
    id: input.id,
    code: input.code,
    title: input.organizationName,
    subtitle: `${stageLabel(input.stage)} · ${input.mode === 'quote' ? '見積あり' : '定額'}`,
    verdict,
    workflow,
    findings: ordered,
    lines,
    quotedLines: input.quotedLines,
    quotedTotalYen,
    manDay: {
      quoted: input.quotedManDays,
      actual: input.manDays,
      delta,
      feeDelta,
      aligned,
    },
    originStationId: origin,
    originName: stationName(origin),
    route,
    subtotalYen,
    taxYen,
    totalYen: subtotalYen + taxYen,
    qscRef: input.qscRef,
    decisionDate: input.decisionDate,
    auditStart: input.auditStart,
    confirmedOn: ops?.confirmedOn ?? null,
    invoicedOn: ops?.invoicedOn ?? null,
    note: ops?.note ?? null,
    nextAction: billingNextAction(verdict, workflow, delta),
    meta: [
      input.qscRef,
      unique.join('・'),
      input.singleSiteFixed ? 'シングル定額' : '実費交通',
    ],
  }
}
