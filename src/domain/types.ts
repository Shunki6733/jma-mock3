export const APP_TODAY = '2026-11-22'

export const STANDARDS = [
  'QMS',
  'EMS',
  'ISMS',
  'FSMS',
  'FSSC',
  'JFS-C',
] as const
export type StandardCode = (typeof STANDARDS)[number]

export const PAY_ROLES = [
  'leader',
  'member',
  'observer',
  'witness',
  'witness_leader',
  'evaluator',
  'technical_expert',
] as const
export type PayRole = (typeof PAY_ROLES)[number]

export type EntityKind = 'individual' | 'corporation'
export type AuditStage =
  | 'stage1'
  | 'stage2'
  | 'surveillance'
  | 'renewal'
  | 'special'
export type BillingStage =
  | 'initial_stage1'
  | 'initial_stage2'
  | 'surveillance'
  | 'renewal'
  | 'special'

export type TravelMode =
  | 'subway'
  | 'local'
  | 'shinkansen'
  | 'limited'
  | 'airplane'
  | 'taxi'
  | 'rental'
  | 'private_car'

export type SeatClass = 'none' | 'ordinary' | 'green' | 'j_class'
export type TicketKind =
  | 'normal'
  | 'round'
  | 'saver'
  | 'special_saver'
  | 'tokubin'

export interface ClaimLeg {
  mode: TravelMode
  from: string
  to: string
  km: number
  fareYen: number
  seat: SeatClass
  ticketKind: TicketKind
  receipt: boolean
  pointsYen: number
  /** 指示書で認めた区間、または事前了承済み */
  approved: boolean
  reason: string
  jClassMargin: boolean
  /** レンタカー5条件をすべて満たす */
  rentalReady: boolean
}

export interface LodgingNight {
  date: string
  amountYen: number
  arrangedBy: 'organization' | 'self' | 'fixed'
  timing: 'pre' | 'during' | 'post'
  receipt: boolean
  pointsYen: number
  breakfastYen: number
  postApproved: boolean
  postReason: string
}

export interface ReportClaim {
  hq: boolean
  scheme: 'none' | 'single' | 'both'
  extraSpecs: number
  haviCostco: boolean
}

export interface AuditPayment {
  kind: 'audit'
  id: string
  code: string
  auditorName: string
  homeStationId: string
  organizationName: string
  orgStationId: string
  receivedOn: string
  approvedOn: string | null
  entity: EntityKind
  qualifiedInvoice: boolean
  role: PayRole
  /** 複合でもリーダーウィットネス規格があり、日当はメンバー単価 */
  memberRateDespiteLeader: boolean
  pairedEvaluator: boolean
  standards: StandardCode[]
  manDays: number
  /** 当日中止になった工数。日当はこの半分 */
  cancelledManDays: number
  teamHeadcount: number
  stage: AuditStage
  initialAudit: boolean
  /** 大型手当の判定に使う、その段階のチーム総工数 */
  largeManDays: number
  siteLeader: boolean
  fullRemote: boolean
  accreditation: boolean
  report: ReportClaim | null
  reportSubmitted: boolean
  auditStart: string
  onsite: boolean
  /** 指示書が認める駅から組織までのタクシー */
  taxiAllowanceYen: number
  legs: ClaimLeg[]
  nights: LodgingNight[]
  lunchYen: number
  claimedCompensationYen: number
}

export interface GfsiDay {
  date: string
  manDays: number
  includesFood: boolean
  report: 'none' | 'hq' | 'single' | 'both'
}

export interface MonthlyPayment {
  kind: 'monthly'
  id: string
  code: string
  auditorName: string
  month: string
  receivedOn: string
  approvedOn: string | null
  entity: EntityKind
  qualifiedInvoice: boolean
  days: GfsiDay[]
  claimedYen: number
}

export type PaymentCase = AuditPayment | MonthlyPayment

export interface PlanChange {
  kind: 'change' | 'cancel'
  eventOn: string
  forceMajeure: boolean
  travelStartedYen: number
}

export interface BillingCase {
  id: string
  code: string
  organizationName: string
  qscRef: string
  mode: 'quote' | 'fixed'
  prefecture: string
  stationId: string
  siteWalkKm: number
  employees: number
  alreadyHasOtherMs: boolean
  standards: StandardCode[]
  sites: number
  stage: BillingStage
  manDays: number
  quotedManDays: number | null
  headcount: number
  nights: number
  singleSiteFixed: boolean
  lodgingActualYen: number
  taxiActualYen: number
  decisionDate: string
  auditStart: string
  planChange: PlanChange | null
  certificates: {
    ja: number
    jaEn: number
    fsscJaEn: number
    copy: number
    sub: number
  }
  maintenanceStandards: number
  /** 発行済み見積の明細。定額組織は null */
  quotedLines: MoneyLine[] | null
}

/** 申請書の交通費・宿泊費定額化。A は対象外、B は承諾、C は不承諾 */
export type FixedFeeChoice = 'A' | 'B' | 'C'

export interface OrgMaster {
  id: string
  name: string
  qscRef: string
  prefecture: string
  stationId: string
  siteWalkKm: number
  employees: number
  siteCount: number
  standards: StandardCode[]
  alreadyHasOtherMs: boolean
  fixedFee: FixedFeeChoice
}

export interface AuditorMaster {
  id: string
  name: string
  entity: EntityKind
  qualifiedInvoice: boolean
  homeStationId: string
}

export interface ScheduleEntry {
  date: string
  auditorId: string
  role: PayRole
  manDays: number
  start: string
  cancelled: boolean
  /** オブザーバーなど工数外。人数には含め、請求工数には含めない */
  offEffort: boolean
}

export interface AuditPlan {
  id: string
  code: string
  organizationId: string
  quoteId: string | null
  quoteCode: string | null
  /** 見積書に書いた工数。定額で見積を出さない場合は null */
  quotedManDays: number | null
  billingId: string | null
  billingCode: string | null
  paymentIds: string[]
  stage: AuditStage
  billingStage: BillingStage
  initialAudit: boolean
  standards: StandardCode[]
  decisionDate: string
  auditStart: string
  onsite: boolean
  siteLeaderAuditorId: string | null
  accreditation: boolean
  report: ReportClaim | null
  reportSubmittedBy: string[]
  taxiAllowanceYen: number
  lodgingArrangedBy: 'organization' | 'self' | 'fixed'
  days: ScheduleEntry[]
  /** 日程に書ききれないときの、計画部門が指示した段階の総工数 */
  instructedTeamManDays: number | null
  planChange: PlanChange | null
  nights: number
  lodgingActualYen: number
  taxiActualYen: number
  maintenanceStandards: number
  certificates: BillingCase['certificates']
  memberRateAuditorIds: string[]
  pairedEvaluatorIds: string[]
}

export interface ExpenseClaim {
  paymentId: string
  code: string
  planId: string
  auditorId: string
  receivedOn: string
  approvedOn: string | null
  legs: ClaimLeg[]
  nights: LodgingNight[]
  lunchYen: number
  /** null のときは規程額どおりの請求 */
  claimedCompensationYen: number | null
}

export interface QuoteDocument {
  id: string
  code: string
  organizationId: string
  planId: string
  issuedOn: string
  stage: BillingStage
  manDays: number
  headcount: number
  nights: number
  lines: MoneyLine[]
  subtotalYen: number
  taxYen: number
  totalYen: number
}

export interface MoneyLine {
  code: string
  label: string
  clause: string
  amount: number
  note: string
}

export type Severity = 'info' | 'warn' | 'block'

export interface Finding {
  code: string
  severity: Severity
  clause: string
  message: string
}

export type Verdict = 'match' | 'review' | 'reject' | 'hold'

export type PaymentWorkflowStatus = 'open' | 'approved' | 'returned'
export type BillingWorkflowStatus = 'draft' | 'confirmed' | 'invoiced'

export interface PaymentOpsState {
  status: PaymentWorkflowStatus
  approvedOn: string | null
  returnNote: string | null
}

export interface BillingOpsState {
  status: BillingWorkflowStatus
  confirmedOn: string | null
  invoicedOn: string | null
  note: string | null
}

export type OperationEventKind =
  | 'approve'
  | 'return'
  | 'resubmit'
  | 'report_confirm'
  | 'override'
  | 'confirm_billing'
  | 'issue_invoice'
  | 'plan_edit'

export interface OperationEvent {
  id: string
  at: string
  actor: string
  targetType: 'payment' | 'billing' | 'plan'
  targetId: string
  kind: OperationEventKind
  message: string
}

export interface Workspace {
  auditors: AuditorMaster[]
  organizations: OrgMaster[]
  plans: AuditPlan[]
  claims: ExpenseClaim[]
  monthlyPayments: MonthlyPayment[]
  paymentOps: Record<string, PaymentOpsState>
  billingOps: Record<string, BillingOpsState>
  events: OperationEvent[]
}

export interface RouteLeg {
  fromId: string
  toId: string
  fromName: string
  toName: string
  km: number
  minutes: number
  mode: TravelMode
  fare: number
}

export interface RouteQuote {
  fromId: string
  toId: string
  found: boolean
  legs: RouteLeg[]
  oneWayKm: number
  oneWayMinutes: number
  oneWayFare: number
  roundTripFare: number
  roundTripDiscount: boolean
  airplaneKm: number
}

export interface SettledPayment {
  id: string
  kind: 'audit' | 'monthly'
  code: string
  title: string
  subtitle: string
  verdict: Verdict
  workflow: PaymentWorkflowStatus
  findings: Finding[]
  lines: MoneyLine[]
  claimedCompensationYen: number
  expectedCompensationYen: number
  travelExpectedYen: number
  travelClaimedYen: number
  travelPayableYen: number
  lodgingExpectedYen: number
  lodgingClaimedYen: number
  lodgingPayableYen: number
  lunchYen: number
  adjustmentLabel: string
  adjustmentRate: number
  adjustmentYen: number
  withholdingYen: number
  netYen: number
  claimedTotalYen: number
  payableNow: boolean
  receivedOn: string
  approvedOn: string | null
  dueOn: string | null
  entity: EntityKind
  qualifiedInvoice: boolean
  auditStart: string | null
  departureTime: string | null
  stayRuleAllowed: boolean | null
  reportSubmitted: boolean | null
  hasUnapprovedShortFlight: boolean
  returnNote: string | null
  returnDraft: string
  nextAction: string
  route: RouteQuote | null
  legs: ClaimLeg[]
  nights: LodgingNight[]
  meta: string[]
}

export interface ManDayCheck {
  quoted: number | null
  actual: number
  delta: number | null
  feeDelta: number | null
  aligned: boolean
}

export interface SettledBilling {
  id: string
  code: string
  title: string
  subtitle: string
  verdict: Verdict
  workflow: BillingWorkflowStatus
  findings: Finding[]
  lines: MoneyLine[]
  quotedLines: MoneyLine[] | null
  quotedTotalYen: number | null
  manDay: ManDayCheck
  originStationId: string
  originName: string
  route: RouteQuote
  subtotalYen: number
  taxYen: number
  totalYen: number
  qscRef: string
  decisionDate: string
  auditStart: string
  confirmedOn: string | null
  invoicedOn: string | null
  note: string | null
  nextAction: string
  meta: string[]
}
