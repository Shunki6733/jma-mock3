import { match } from 'ts-pattern'

import {
  departsBefore0630,
  earliestDeparture,
  paymentDue,
} from '@/domain/dates'
import { quoteRoute, stationName } from '@/domain/route'
import type {
  AuditPayment,
  ClaimLeg,
  Finding,
  GfsiDay,
  MoneyLine,
  MonthlyPayment,
  PaymentOpsState,
  PayRole,
  ReportClaim,
  SettledPayment,
  StandardCode,
  Verdict,
} from '@/domain/types'

const RATE: Record<1 | 2 | 3 | 4, { leader: number; member: number }> = {
  1: { leader: 49000, member: 44000 },
  2: { leader: 52000, member: 47000 },
  3: { leader: 55000, member: 50000 },
  4: { leader: 60000, member: 53000 },
}

const TECHNICAL_DAILY = 33000
const PAIRED_EVALUATOR = 10000
const SITE_LEADER = 47000
const INITIAL_ADDON = 19000
const ACCREDITATION = 30000
const REMOTE_SHORT = 5000
const REMOTE_LONG = 10000
const GFSI_DAY = 10000
const GFSI_REPORT_HQ = 10000
const GFSI_REPORT_SCHEME = 30000
const REPORT_HQ = 20000
const REPORT_SINGLE = 60000
const REPORT_BOTH = 90000
const REPORT_EXTRA = 20000
const REPORT_HAVI = 20000
const LEADER_REPORT_GATE = '2026-04-01'

function band(count: number): 1 | 2 | 3 | 4 {
  if (count <= 1) return 1
  if (count === 2) return 2
  if (count === 3) return 3
  return 4
}

export function standardCount(standards: readonly StandardCode[]): number {
  const unique = [...new Set(standards)]
  const only = unique[0]
  if (unique.length === 1 && (only === 'FSSC' || only === 'JFS-C')) return 2
  return Math.min(4, unique.length)
}

export function dailyRate(
  role: PayRole,
  standards: readonly StandardCode[],
  memberRateDespiteLeader: boolean,
): number {
  const table = RATE[band(standardCount(standards))]
  return match(role)
    .with('leader', () =>
      memberRateDespiteLeader ? table.member : table.leader,
    )
    .with('member', 'witness_leader', () => table.member)
    .with('evaluator', () => table.leader)
    .with('technical_expert', () => TECHNICAL_DAILY)
    .with('observer', 'witness', () => 0)
    .exhaustive()
}

export function teamLeaderAllowance(headcount: number): number {
  if (headcount >= 4) return 38000
  if (headcount >= 2) return 28000
  return 19000
}

export function compositeAddon(count: number): number {
  if (count >= 4) return 65000
  if (count === 3) return 47000
  if (count === 2) return 28000
  return 0
}

export function largeAllowance(manDays: number): number {
  if (manDays >= 30) return 100000
  if (manDays >= 20) return 75000
  if (manDays >= 15) return 50000
  return 0
}

export function reportAllowance(report: ReportClaim | null): number {
  if (!report) return 0
  let amount = report.hq ? REPORT_HQ : 0
  if (report.scheme === 'single') {
    amount += REPORT_SINGLE + report.extraSpecs * REPORT_EXTRA
  }
  if (report.scheme === 'both') {
    amount += REPORT_BOTH + report.extraSpecs * REPORT_EXTRA
  }
  if (report.haviCostco) amount += REPORT_HAVI
  return amount
}

export function consumptionAdjustment(
  on: string,
  qualified: boolean,
): { rate: number; label: string } {
  if (qualified) return { rate: 0.1, label: '消費税' }
  if (on <= '2026-09-30') return { rate: 0.08, label: '経過措置' }
  if (on <= '2028-09-30') return { rate: 0.07, label: '経過措置' }
  if (on <= '2031-09-30') return { rate: 0.05, label: '経過措置' }
  return { rate: 0, label: '経過措置終了' }
}

/** 居住者の報酬。100万円以下は 10.21%、超過分は 20.42% */
export function withholdingTax(amount: number): number {
  if (amount <= 0) return 0
  if (amount <= 1_000_000) return Math.floor((amount * 1021) / 10000)
  return 102_100 + Math.floor(((amount - 1_000_000) * 2042) / 10000)
}

export function gfsiSupplement(days: readonly GfsiDay[]): {
  monthManDays: number
  foodManDays: number
  dayBonus: number
  reportCount: number
  reportBonus: number
  total: number
} {
  const monthManDays = days.reduce((sum, day) => sum + day.manDays, 0)
  const foodManDays = days
    .filter((day) => day.includesFood)
    .reduce((sum, day) => sum + day.manDays, 0)
  const reports = days.filter((day) => day.report !== 'none')
  const threshold = monthManDays > 10
  const dayBonus = threshold ? foodManDays * GFSI_DAY : 0
  const reportBonus =
    reports.length >= 3
      ? reports.reduce((sum, day) => {
          if (day.report === 'hq') return sum + GFSI_REPORT_HQ
          if (day.report === 'single' || day.report === 'both') {
            return sum + GFSI_REPORT_SCHEME
          }
          return sum
        }, 0)
      : 0
  return {
    monthManDays,
    foodManDays,
    dayBonus,
    reportCount: reports.length,
    reportBonus,
    total: dayBonus + reportBonus,
  }
}

function yen(amount: number): number {
  return Math.round(amount)
}

function line(
  code: string,
  label: string,
  clause: string,
  amount: number,
  note: string,
): MoneyLine {
  return { code, label, clause, amount, note }
}

export function compensationLines(input: AuditPayment): MoneyLine[] {
  const lines: MoneyLine[] = []
  const worked = Math.max(0, input.manDays - input.cancelledManDays)
  const paidDays = worked + input.cancelledManDays * 0.5
  const fullyCancelled = input.manDays > 0 && worked === 0
  const allowanceFactor = fullyCancelled ? 0.5 : 1
  const rate = dailyRate(
    input.role,
    input.standards,
    input.memberRateDespiteLeader,
  )
  if (rate > 0 && paidDays > 0) {
    lines.push(
      line(
        'daily',
        '審査報酬',
        'AA405 4.1 / 別紙(1)',
        yen(rate * paidDays),
        input.cancelledManDays > 0
          ? `指示工数 ${input.manDays} 人日のうち当日中止 ${input.cancelledManDays} 人日は半額`
          : `${paidDays} 人日 × ${rate.toLocaleString('ja-JP')}円`,
      ),
    )
  }
  const paysLeaderAllowance =
    input.role === 'leader' || input.memberRateDespiteLeader
  if (input.role === 'leader') {
    const team = teamLeaderAllowance(input.teamHeadcount)
    lines.push(
      line(
        'leader',
        'リーダー手当',
        'AA405 別紙(2)',
        yen(team * allowanceFactor),
        `チーム ${input.teamHeadcount} 人（オブザーバーを含む）`,
      ),
    )
  }
  if (paysLeaderAllowance && !input.memberRateDespiteLeader) {
    const count = standardCount(input.standards)
    if (input.initialAudit && input.stage === 'stage2') {
      lines.push(
        line(
          'initial',
          'リーダー手当加算（初回）',
          'AA405 別紙(3)',
          yen(INITIAL_ADDON * allowanceFactor),
          '第1段階と第2段階で1件。第2段階で請求',
        ),
      )
    }
    const composite = compositeAddon(count)
    if (composite > 0) {
      lines.push(
        line(
          'composite',
          'リーダー手当加算（複合）',
          'AA405 別紙(3)',
          yen(composite * allowanceFactor),
          `${count} 規格`,
        ),
      )
    }
    const large = largeAllowance(input.largeManDays)
    if (large > 0) {
      lines.push(
        line(
          'large',
          'リーダー手当加算（大型）',
          'AA405 別紙(3)',
          yen(large * allowanceFactor),
          `この段階の総工数 ${input.largeManDays} 人日`,
        ),
      )
    }
  }
  const foodSite =
    input.standards.includes('FSSC') || input.standards.includes('JFS-C')
  if (input.role === 'leader' && input.siteLeader && foodSite) {
    lines.push(
      line(
        'site',
        'サイトリーダー手当',
        'AA405 別紙(4)',
        yen(SITE_LEADER * allowanceFactor),
        'FSSC / JFS-C の登録事業所',
      ),
    )
  }
  const report = reportAllowance(input.report)
  if (report > 0) {
    lines.push(
      line(
        'report',
        '報告書作成手当',
        'AA405 別紙(5)',
        yen(report * allowanceFactor),
        'サイト別報告書',
      ),
    )
  }
  if (
    input.pairedEvaluator &&
    (input.role === 'leader' || input.role === 'member')
  ) {
    lines.push(
      line(
        'paired',
        '評価者報酬（ペア）',
        'AA405 別紙(6)',
        PAIRED_EVALUATOR,
        '審査参加に加えての評価',
      ),
    )
  }
  if (
    input.accreditation &&
    (input.role === 'leader' ||
      input.role === 'member' ||
      input.role === 'witness_leader')
  ) {
    lines.push(
      line(
        'accreditation',
        '認定審査報酬',
        'AA405 別紙(8)',
        yen(ACCREDITATION * allowanceFactor),
        '立会対象チームへの参加',
      ),
    )
  }
  if (input.fullRemote && worked > 0) {
    lines.push(
      line(
        'remote',
        'フルリモート審査手当',
        'AA405 別紙(9)',
        input.manDays >= 4 ? REMOTE_LONG : REMOTE_SHORT,
        input.manDays >= 4 ? '4日以上' : '4日未満',
      ),
    )
  }
  return lines
}

export function compensationTotal(input: AuditPayment): number {
  return compensationLines(input).reduce((sum, item) => sum + item.amount, 0)
}

function finding(
  code: string,
  severity: Finding['severity'],
  clause: string,
  message: string,
): Finding {
  return { code, severity, clause, message }
}

function legFindings(leg: ClaimLeg): Finding[] {
  const found: Finding[] = []
  const where = `${leg.from}→${leg.to}`
  if (leg.mode === 'private_car') {
    found.push(
      finding(
        'private-car',
        'block',
        'AA405 5.1(4)',
        `${where} の自家用車は支払対象外。`,
      ),
    )
  }
  if (leg.seat === 'green') {
    found.push(
      finding(
        'green',
        'block',
        'AA405 5.1(1)',
        `${where} はグリーン車。負担は普通指定席まで。`,
      ),
    )
  }
  if (
    (leg.mode === 'shinkansen' ||
      leg.mode === 'limited' ||
      leg.seat === 'ordinary') &&
    leg.km < 50 &&
    !leg.approved
  ) {
    found.push(
      finding(
        'short-express',
        'block',
        'AA405 5.1(1)',
        `${where} は ${leg.km}km。新幹線・特急・指定席は 50km 以上が原則。`,
      ),
    )
  }
  if (leg.mode === 'airplane' && leg.km < 700 && !leg.approved) {
    found.push(
      finding(
        'short-flight',
        'block',
        'AA405 5.1(2)',
        `${where} の航空区間は ${leg.km}km。700km 未満は事前了承が必要。`,
      ),
    )
  }
  if (leg.mode === 'airplane' && leg.ticketKind === 'special_saver') {
    found.push(
      finding(
        'special-saver',
        'block',
        'AA405 5.1(2)',
        `${where} の先特割（スペシャルセイバー）は利用不可。`,
      ),
    )
  }
  if (leg.seat === 'j_class') {
    const ok =
      (leg.ticketKind === 'saver' || leg.ticketKind === 'tokubin') &&
      leg.jClassMargin &&
      leg.receipt
    if (!ok) {
      found.push(
        finding(
          'j-class',
          'block',
          'AA405 5.1(2)',
          `${where} の J クラスは、セイバー等・前後の余裕・クラスが分かる領収書が揃っていない。`,
        ),
      )
    }
  }
  if (
    (leg.mode === 'airplane' || leg.mode === 'taxi' || leg.mode === 'rental') &&
    !leg.receipt
  ) {
    found.push(
      finding(
        'receipt',
        'block',
        'AA405 5.1',
        `${where} は領収書が必要（航空運賃・タクシー・レンタカー）。`,
      ),
    )
  }
  if (leg.mode === 'taxi' && !leg.approved && leg.reason.trim() === '') {
    found.push(
      finding(
        'taxi',
        'block',
        'AA405 5.1(3)',
        `${where} のタクシーは指示書の範囲外で、理由の記載もない。`,
      ),
    )
  }
  if (leg.mode === 'rental' && !leg.rentalReady) {
    found.push(
      finding(
        'rental',
        'block',
        'AA405 5.1(4)',
        `${where} のレンタカーは、30分以上・代替なし・全員同乗・連続2日以上・部門長承認を満たしていない。`,
      ),
    )
  }
  if (leg.pointsYen > 0) {
    found.push(
      finding(
        'points',
        'info',
        'AA405 5.1',
        `${where} のポイント充当 ${leg.pointsYen.toLocaleString('ja-JP')}円は対象外。`,
      ),
    )
  }
  return found
}

function lodgingClaimed(input: AuditPayment): number {
  return input.nights.reduce((sum, night) => sum + night.amountYen, 0)
}

function assessStay(
  input: AuditPayment,
  travelMinutes: number,
): { payable: number; findings: Finding[] } {
  const findings: Finding[] = []
  const allowed =
    input.onsite && departsBefore0630(travelMinutes, input.auditStart)
  let payable = 0
  for (const night of input.nights) {
    const label = night.date
    const postOk =
      night.timing === 'post' &&
      night.postApproved &&
      night.postReason.trim() !== ''
    if (night.timing === 'post' && !postOk) {
      findings.push(
        finding(
          'post-stay',
          'block',
          'AA405 5.2(4)',
          `${label} の後泊は、甲の了解と理由がないため対象外。`,
        ),
      )
      continue
    }
    if (night.timing !== 'post' && !allowed) {
      const depart = earliestDeparture(travelMinutes, input.auditStart)
      findings.push(
        finding(
          'lodging-rule',
          'block',
          'AA405 5.2(1)',
          depart
            ? `${label} は ${depart} 出発で開始 30 分前に到着できるため、6:30 基準により宿泊対象外。`
            : `${label} は、6:30 以降の出発で開始 30 分前に到着できるため宿泊対象外。`,
        ),
      )
      continue
    }
    if (!night.receipt) {
      findings.push(
        finding(
          'lodging-receipt',
          'block',
          'AA405 5.2',
          `${label} の宿泊費に領収書がない。`,
        ),
      )
      continue
    }
    const breakfast =
      night.arrangedBy === 'organization' ? night.breakfastYen : 0
    if (breakfast > 0) {
      findings.push(
        finding(
          'breakfast',
          'info',
          'AA405 5.2(2)',
          `${label} の朝食 ${breakfast.toLocaleString('ja-JP')}円は自己負担。`,
        ),
      )
    }
    if (night.pointsYen > 0) {
      findings.push(
        finding(
          'lodging-points',
          'info',
          'AA405 5.2',
          `${label} のポイント充当 ${night.pointsYen.toLocaleString('ja-JP')}円は対象外。`,
        ),
      )
    }
    if (night.arrangedBy === 'fixed') {
      findings.push(
        finding(
          'fixed-lodging',
          'info',
          'AA405 5.2(3)-3',
          `${label} は定額組織。組織への請求は 1 泊 6,800 円（税別）だが、審査員へは領収書の実費を支払う。`,
        ),
      )
    }
    payable += Math.max(0, night.amountYen - night.pointsYen - breakfast)
  }
  return { payable, findings }
}

function verdictOf(findings: Finding[], hold: boolean): Verdict {
  if (findings.some((item) => item.severity === 'block')) return 'reject'
  if (hold) return 'hold'
  if (findings.some((item) => item.severity === 'warn')) return 'review'
  return 'match'
}

function sortFindings(findings: Finding[]): Finding[] {
  const rank = { block: 0, warn: 1, info: 2 }
  return findings.toSorted(
    (left, right) => rank[left.severity] - rank[right.severity],
  )
}

function buildReturnDraft(
  auditorName: string,
  code: string,
  findings: readonly Finding[],
): string {
  const issues = findings.filter((item) => item.severity !== 'info')
  if (issues.length === 0) return ''
  const bullets = issues.map((item) => `・${item.message}（${item.clause}）`)
  return [
    `${auditorName} 様`,
    '',
    `請求 ${code} につきまして、AA405「審査支払報酬基準」に基づく照合の結果、以下の点をご確認ください。`,
    ...bullets,
    '',
    'ご確認・訂正のうえ、アイネットより再提出をお願いいたします。',
  ].join('\n')
}

function paymentNextAction(
  verdict: Verdict,
  workflow: PaymentOpsState['status'],
  hasShortFlight: boolean,
): string {
  if (workflow === 'approved') return '承認済・振込データ出力可'
  if (workflow === 'returned') return '差戻し済・審査員の再提出待ち'
  if (verdict === 'hold') return '審査報告書類の提出を確認'
  if (verdict === 'reject') {
    return hasShortFlight
      ? '事前了承を確認、または差戻し'
      : '差戻し文面を確認して返却'
  }
  if (verdict === 'review') return '規程上限での採用を確認して承認'
  return '規程一致・承認して支払確定'
}

export function settleAudit(
  input: AuditPayment,
  ops?: PaymentOpsState,
): SettledPayment {
  const lines = compensationLines(input)
  const expectedCompensationYen = lines.reduce(
    (sum, item) => sum + item.amount,
    0,
  )
  const findings: Finding[] = []
  const route = input.onsite
    ? quoteRoute(input.homeStationId, input.orgStationId)
    : null
  if (input.onsite && route && !route.found) {
    findings.push(
      finding(
        'no-route',
        'block',
        'AA405 5.1',
        `${stationName(input.homeStationId)} から ${stationName(input.orgStationId)} の経路を算出できない。`,
      ),
    )
  }
  for (const leg of input.legs) findings.push(...legFindings(leg))
  const travelClaimedYen = input.legs.reduce(
    (sum, leg) => sum + Math.max(0, leg.fareYen - leg.pointsYen),
    0,
  )
  const travelExpectedYen = input.onsite
    ? (route?.roundTripFare ?? 0) + input.taxiAllowanceYen
    : 0
  if (!input.onsite && travelClaimedYen > 0) {
    findings.push(
      finding(
        'remote-travel',
        'block',
        'AA405 別紙(9)',
        'フルリモートなのに交通費が請求されている。',
      ),
    )
  }
  const travelBlocked = findings.some((item) => item.severity === 'block')
  let travelPayableYen = 0
  if (input.onsite && !travelBlocked) {
    if (travelClaimedYen > travelExpectedYen) {
      findings.push(
        finding(
          'travel-over',
          'warn',
          'AA405 5.1',
          `交通費の請求 ${travelClaimedYen.toLocaleString('ja-JP')}円は、合理的経路 ${travelExpectedYen.toLocaleString('ja-JP')}円を上回る。採用額は規程額で頭打ちにする。`,
        ),
      )
      travelPayableYen = travelExpectedYen
    } else {
      if (travelClaimedYen < travelExpectedYen) {
        findings.push(
          finding(
            'travel-under',
            'info',
            'AA405 5.1',
            `交通費の請求は規程額より ${(travelExpectedYen - travelClaimedYen).toLocaleString('ja-JP')}円少ない。請求額を採用する。`,
          ),
        )
      }
      travelPayableYen = travelClaimedYen
    }
  }
  const travelMinutes = route?.oneWayMinutes ?? 0
  const departureTime = input.onsite
    ? earliestDeparture(travelMinutes, input.auditStart)
    : null
  const stayRuleAllowed = input.onsite
    ? departsBefore0630(travelMinutes, input.auditStart)
    : false
  const stay = assessStay(input, travelMinutes)
  findings.push(...stay.findings)
  if (input.lunchYen > 0) {
    findings.push(
      finding(
        'lunch',
        'block',
        'AA405 5.3',
        `昼食 ${input.lunchYen.toLocaleString('ja-JP')}円は審査員負担。`,
      ),
    )
  }
  if (expectedCompensationYen !== input.claimedCompensationYen) {
    findings.push(
      finding(
        'reward-gap',
        'block',
        'AA405 4.1',
        `報酬・手当の請求 ${input.claimedCompensationYen.toLocaleString('ja-JP')}円は、指示書から算出した ${expectedCompensationYen.toLocaleString('ja-JP')}円と一致しない。`,
      ),
    )
  }
  const hold =
    input.role === 'leader' &&
    !input.reportSubmitted &&
    input.receivedOn >= LEADER_REPORT_GATE
  if (hold) {
    findings.push(
      finding(
        'report-gate',
        'warn',
        'AA405 3.1(3)',
        'リーダーは審査報告書類の提出を確認してから承認する。メンバーには適用しない。',
      ),
    )
  }
  const adjustment = consumptionAdjustment(
    input.receivedOn,
    input.qualifiedInvoice,
  )
  const adjustmentYen = Math.floor(expectedCompensationYen * adjustment.rate)
  const withholdingYen =
    input.entity === 'individual' ? withholdingTax(expectedCompensationYen) : 0
  const lodgingClaimedYen = lodgingClaimed(input)
  const netYen =
    expectedCompensationYen +
    adjustmentYen +
    travelPayableYen +
    stay.payable -
    withholdingYen
  const claimedTotalYen =
    input.claimedCompensationYen +
    travelClaimedYen +
    lodgingClaimedYen +
    input.lunchYen
  const ordered = sortFindings(findings)
  const verdict = verdictOf(ordered, hold)
  const effectiveApprovedOn = ops?.approvedOn ?? input.approvedOn
  const workflow: PaymentOpsState['status'] =
    ops?.status ??
    (effectiveApprovedOn && verdict === 'match' ? 'approved' : 'open')
  const hasUnapprovedShortFlight = input.legs.some(
    (leg) => leg.mode === 'airplane' && leg.km < 700 && !leg.approved,
  )
  const dueOn =
    effectiveApprovedOn && (verdict === 'match' || verdict === 'review')
      ? paymentDue(effectiveApprovedOn, input.entity)
      : null
  return {
    id: input.id,
    kind: 'audit',
    code: input.code,
    title: input.auditorName,
    subtitle: input.organizationName,
    verdict,
    workflow,
    findings: ordered,
    lines,
    claimedCompensationYen: input.claimedCompensationYen,
    expectedCompensationYen,
    travelExpectedYen,
    travelClaimedYen,
    travelPayableYen,
    lodgingExpectedYen: stay.payable,
    lodgingClaimedYen,
    lodgingPayableYen: stay.payable,
    lunchYen: input.lunchYen,
    adjustmentLabel: adjustment.label,
    adjustmentRate: adjustment.rate,
    adjustmentYen,
    withholdingYen,
    netYen,
    claimedTotalYen,
    payableNow: verdict === 'match' || verdict === 'review',
    receivedOn: input.receivedOn,
    approvedOn: effectiveApprovedOn,
    dueOn,
    entity: input.entity,
    qualifiedInvoice: input.qualifiedInvoice,
    auditStart: input.auditStart,
    departureTime,
    stayRuleAllowed,
    reportSubmitted: input.role === 'leader' ? input.reportSubmitted : null,
    hasUnapprovedShortFlight,
    returnNote: ops?.returnNote ?? null,
    returnDraft: buildReturnDraft(input.auditorName, input.code, ordered),
    nextAction: paymentNextAction(verdict, workflow, hasUnapprovedShortFlight),
    route,
    legs: input.legs,
    nights: input.nights,
    meta: [
      input.entity === 'individual' ? '個人' : '法人',
      input.qualifiedInvoice ? 'インボイス登録' : '免税（経過措置）',
      input.onsite ? '現地' : 'フルリモート',
    ],
  }
}

export function settleMonthly(
  input: MonthlyPayment,
  ops?: PaymentOpsState,
): SettledPayment {
  const bonus = gfsiSupplement(input.days)
  const lines = [
    line(
      'gfsi-day',
      'GFSI 稼働加算',
      'AA405 別紙(11)B',
      bonus.dayBonus,
      `月間 ${bonus.monthManDays} 人日。食品を含む ${bonus.foodManDays} 人日が加算対象`,
    ),
    line(
      'gfsi-report',
      'GFSI 報告書加算',
      'AA405 別紙(11)C',
      bonus.reportBonus,
      `報告書 ${bonus.reportCount} 件`,
    ),
  ].filter((item) => item.amount > 0)
  const findings: Finding[] = []
  if (bonus.monthManDays <= 10) {
    findings.push(
      finding(
        'gfsi-under',
        'info',
        'AA405 別紙(11)B',
        `月間 ${bonus.monthManDays} 人日は 10.0 人日を超えていない。稼働加算はない。`,
      ),
    )
  }
  if (bonus.total !== input.claimedYen) {
    findings.push(
      finding(
        'gfsi-gap',
        'block',
        'AA405 別紙(11)',
        `追加報酬の請求 ${input.claimedYen.toLocaleString('ja-JP')}円は、集計 ${bonus.total.toLocaleString('ja-JP')}円と一致しない。`,
      ),
    )
  }
  const adjustment = consumptionAdjustment(
    input.receivedOn,
    input.qualifiedInvoice,
  )
  const adjustmentYen = Math.floor(bonus.total * adjustment.rate)
  const withholdingYen =
    input.entity === 'individual' ? withholdingTax(bonus.total) : 0
  const ordered = sortFindings(findings)
  const verdict = verdictOf(ordered, false)
  const effectiveApprovedOn = ops?.approvedOn ?? input.approvedOn
  const workflow: PaymentOpsState['status'] =
    ops?.status ??
    (effectiveApprovedOn && verdict === 'match' ? 'approved' : 'open')
  const dueOn =
    effectiveApprovedOn && verdict === 'match'
      ? paymentDue(effectiveApprovedOn, input.entity)
      : null
  return {
    id: input.id,
    kind: 'monthly',
    code: input.code,
    title: input.auditorName,
    subtitle: `${input.month} の GFSI 追加報酬`,
    verdict,
    workflow,
    findings: ordered,
    lines,
    claimedCompensationYen: input.claimedYen,
    expectedCompensationYen: bonus.total,
    travelExpectedYen: 0,
    travelClaimedYen: 0,
    travelPayableYen: 0,
    lodgingExpectedYen: 0,
    lodgingClaimedYen: 0,
    lodgingPayableYen: 0,
    lunchYen: 0,
    adjustmentLabel: adjustment.label,
    adjustmentRate: adjustment.rate,
    adjustmentYen,
    withholdingYen,
    netYen: bonus.total + adjustmentYen - withholdingYen,
    claimedTotalYen: input.claimedYen,
    payableNow: verdict === 'match' || verdict === 'review',
    receivedOn: input.receivedOn,
    approvedOn: effectiveApprovedOn,
    dueOn,
    entity: input.entity,
    qualifiedInvoice: input.qualifiedInvoice,
    auditStart: null,
    departureTime: null,
    stayRuleAllowed: null,
    reportSubmitted: null,
    hasUnapprovedShortFlight: false,
    returnNote: ops?.returnNote ?? null,
    returnDraft: buildReturnDraft(input.auditorName, input.code, ordered),
    nextAction: paymentNextAction(verdict, workflow, false),
    route: null,
    legs: [],
    nights: [],
    meta: [
      input.entity === 'individual' ? '個人' : '法人',
      input.qualifiedInvoice ? 'インボイス登録' : '免税（経過措置）',
      `稼働 ${bonus.monthManDays} 人日`,
    ],
  }
}
