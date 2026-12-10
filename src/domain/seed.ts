import { gfsiSupplement } from '@/domain/compensation'
import { emptyCerts } from '@/domain/documents'
import { quoteRoute, stationName } from '@/domain/route'
import { deriveCatalog, type DerivedCatalog } from '@/domain/workspace'
import type {
  AuditPlan,
  AuditorMaster,
  ClaimLeg,
  ExpenseClaim,
  GfsiDay,
  MonthlyPayment,
  OrgMaster,
  PayRole,
  ScheduleEntry,
  TravelMode,
  Workspace,
} from '@/domain/types'

function row(
  date: string,
  auditorId: string,
  role: PayRole,
  manDays: number,
  start: string,
  offEffort = false,
): ScheduleEntry {
  return {
    date,
    auditorId,
    role,
    manDays,
    start,
    cancelled: false,
    offEffort,
  }
}

function blankPlan(): AuditPlan {
  return {
    id: '',
    code: '',
    organizationId: '',
    quoteId: null,
    quoteCode: null,
    quotedManDays: null,
    billingId: null,
    billingCode: null,
    paymentIds: [],
    stage: 'surveillance',
    billingStage: 'surveillance',
    initialAudit: false,
    standards: ['QMS'],
    decisionDate: '2026-10-01',
    auditStart: '2026-10-01',
    onsite: true,
    siteLeaderAuditorId: null,
    accreditation: false,
    report: null,
    reportSubmittedBy: [],
    taxiAllowanceYen: 0,
    lodgingArrangedBy: 'self',
    days: [],
    instructedTeamManDays: null,
    planChange: null,
    nights: 0,
    lodgingActualYen: 0,
    taxiActualYen: 0,
    maintenanceStandards: 0,
    certificates: emptyCerts(),
    memberRateAuditorIds: [],
    pairedEvaluatorIds: [],
  }
}

function plan(patch: (draft: AuditPlan) => void): AuditPlan {
  const draft = blankPlan()
  patch(draft)
  return draft
}

function claimLeg(partial: {
  mode: TravelMode
  from: string
  to: string
  km: number
  fareYen: number
  seat?: ClaimLeg['seat']
  ticketKind?: ClaimLeg['ticketKind']
  receipt?: boolean
}): ClaimLeg {
  return {
    mode: partial.mode,
    from: partial.from,
    to: partial.to,
    km: partial.km,
    fareYen: partial.fareYen,
    seat: partial.seat ?? 'none',
    ticketKind: partial.ticketKind ?? 'normal',
    receipt: partial.receipt ?? false,
    pointsYen: 0,
    approved: false,
    reason: '',
    jClassMargin: false,
    rentalReady: false,
  }
}

function roundTripClaim(fromId: string, toId: string): ClaimLeg[] {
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
    claimLeg({
      mode,
      from: stationName(fromId),
      to: stationName(toId),
      km: hasAir ? route.airplaneKm : route.oneWayKm,
      fareYen: route.roundTripFare,
      seat: mode === 'shinkansen' ? 'ordinary' : 'none',
      ticketKind: route.roundTripDiscount ? 'round' : 'normal',
      receipt: hasAir,
    }),
  ]
}

const AUDITORS: AuditorMaster[] = [
  {
    id: 'aud-sato',
    name: '佐藤 圭',
    entity: 'corporation',
    qualifiedInvoice: true,
    homeStationId: 'nagoya',
  },
  {
    id: 'aud-sato-m',
    name: '森 下',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'nagoya',
  },
  {
    id: 'aud-sato-o',
    name: '小川 修',
    entity: 'individual',
    qualifiedInvoice: false,
    homeStationId: 'nagoya',
  },
  {
    id: 'aud-suzuki',
    name: '鈴木 真',
    entity: 'individual',
    qualifiedInvoice: false,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-sendai',
    name: '斎藤 航',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'sendai',
  },
  {
    id: 'aud-takahashi',
    name: '高橋 涼',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'yokohama',
  },
  {
    id: 'aud-ito',
    name: '伊藤 咲',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-yoko-l',
    name: '加藤 蓮',
    entity: 'corporation',
    qualifiedInvoice: true,
    homeStationId: 'yokohama',
  },
  {
    id: 'aud-yoko-m',
    name: '村上 葵',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-nakamura',
    name: '中村 亘',
    entity: 'corporation',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-naka-m',
    name: '藤田 恵',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'nagoya',
  },
  {
    id: 'aud-kobayashi',
    name: '小林 茜',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-k2',
    name: '井上 徹',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'hakata',
  },
  {
    id: 'aud-k3',
    name: '松本 純',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'hiroshima',
  },
  {
    id: 'aud-k4',
    name: '木村 碧',
    entity: 'corporation',
    qualifiedInvoice: true,
    homeStationId: 'osaka',
  },
  {
    id: 'aud-k5',
    name: '林 直',
    entity: 'individual',
    qualifiedInvoice: false,
    homeStationId: 'nagoya',
  },
  {
    id: 'aud-mold-l',
    name: '青木 忍',
    entity: 'corporation',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-mold-m',
    name: '石井 学',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'shizuoka',
  },
  {
    id: 'aud-shizuoka',
    name: '三浦 香',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
  {
    id: 'aud-himeji',
    name: '岡田 武',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'osaka',
  },
  {
    id: 'aud-fresh-l',
    name: '西村 彩',
    entity: 'corporation',
    qualifiedInvoice: true,
    homeStationId: 'osaka',
  },
  {
    id: 'aud-fresh-m',
    name: '前田 亮',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'hiroshima',
  },
  {
    id: 'aud-chiba',
    name: '近藤 悠',
    entity: 'individual',
    qualifiedInvoice: true,
    homeStationId: 'tokyo',
  },
]

const ORGS: OrgMaster[] = [
  {
    id: 'org-chubu',
    name: '中部精密株式会社',
    qscRef: 'QSC-24010',
    prefecture: '愛知県',
    stationId: 'nagoya',
    siteWalkKm: 0.4,
    employees: 180,
    siteCount: 1,
    standards: ['QMS', 'EMS'],
    alreadyHasOtherMs: false,
    fixedFee: 'C',
  },
  {
    id: 'org-tohoku',
    name: '東北デバイス株式会社',
    qscRef: 'QSC-24021',
    prefecture: '宮城県',
    stationId: 'sendai',
    siteWalkKm: 0.6,
    employees: 90,
    siteCount: 1,
    standards: ['QMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'C',
  },
  {
    id: 'org-naniwa',
    name: '浪速食品株式会社',
    qscRef: 'QSC-24033',
    prefecture: '大阪府',
    stationId: 'osaka',
    siteWalkKm: 0.8,
    employees: 60,
    siteCount: 1,
    standards: ['QMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'C',
  },
  {
    id: 'org-yokohama',
    name: '横浜機器株式会社',
    qscRef: 'QSC-24044',
    prefecture: '神奈川県',
    stationId: 'yokohama',
    siteWalkKm: 0.5,
    employees: 40,
    siteCount: 1,
    standards: ['EMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'C',
  },
  {
    id: 'org-kinzoku',
    name: '中部金属株式会社',
    qscRef: 'QSC-24055',
    prefecture: '愛知県',
    stationId: 'nagoya',
    siteWalkKm: 1.0,
    employees: 250,
    siteCount: 1,
    standards: ['QMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'C',
  },
  {
    id: 'org-kyushu',
    name: '九州フーズ株式会社',
    qscRef: 'QSC-24066',
    prefecture: '福岡県',
    stationId: 'hakata',
    siteWalkKm: 0.3,
    employees: 400,
    siteCount: 1,
    standards: ['QMS', 'EMS', 'FSMS', 'FSSC'],
    alreadyHasOtherMs: true,
    fixedFee: 'A',
  },
  {
    id: 'org-mold',
    name: '東海モールド株式会社',
    qscRef: 'QSC-24088',
    prefecture: '愛知県',
    stationId: 'nagoya',
    siteWalkKm: 0.3,
    employees: 320,
    siteCount: 1,
    standards: ['QMS'],
    alreadyHasOtherMs: false,
    fixedFee: 'C',
  },
  {
    id: 'org-shizuoka',
    name: '静岡包装株式会社',
    qscRef: 'QSC-24110',
    prefecture: '静岡県',
    stationId: 'shizuoka',
    siteWalkKm: 0.5,
    employees: 80,
    siteCount: 1,
    standards: ['QMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'B',
  },
  {
    id: 'org-himeji',
    name: '姫路鋼材株式会社',
    qscRef: 'QSC-24122',
    prefecture: '兵庫県',
    stationId: 'himeji',
    siteWalkKm: 2,
    employees: 220,
    siteCount: 1,
    standards: ['EMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'B',
  },
  {
    id: 'org-fresh',
    name: '大阪フレッシュ株式会社',
    qscRef: 'QSC-24140',
    prefecture: '大阪府',
    stationId: 'hiroshima',
    siteWalkKm: 0.8,
    employees: 150,
    siteCount: 1,
    standards: ['FSSC', 'JFS-C'],
    alreadyHasOtherMs: false,
    fixedFee: 'C',
  },
  {
    id: 'org-chiba',
    name: '千葉物流株式会社',
    qscRef: 'QSC-24155',
    prefecture: '千葉県',
    stationId: 'kashiwa',
    siteWalkKm: 0.4,
    employees: 40,
    siteCount: 1,
    standards: ['QMS'],
    alreadyHasOtherMs: true,
    fixedFee: 'C',
  },
]

function plans(): AuditPlan[] {
  return [
    plan((draft) => {
      draft.id = 'plan-sato'
      draft.code = 'PLN-2401'
      draft.organizationId = 'org-chubu'
      draft.quoteId = 'quote-sato'
      draft.quoteCode = 'QT-2401'
      draft.quotedManDays = 4
      draft.paymentIds = ['pay-sato']
      draft.stage = 'stage2'
      draft.billingStage = 'initial_stage2'
      draft.initialAudit = true
      draft.standards = ['QMS', 'EMS']
      draft.decisionDate = '2026-10-01'
      draft.auditStart = '2026-10-26'
      draft.reportSubmittedBy = ['aud-sato']
      draft.days = [
        row('2026-10-26', 'aud-sato', 'leader', 1, '09:30'),
        row('2026-10-27', 'aud-sato', 'leader', 1, '09:00'),
        row('2026-10-26', 'aud-sato-m', 'member', 1, '09:30'),
        row('2026-10-27', 'aud-sato-m', 'member', 1, '09:00'),
        row('2026-10-26', 'aud-sato-o', 'observer', 1, '09:30', true),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-suzuki'
      draft.code = 'PLN-2402'
      draft.organizationId = 'org-tohoku'
      draft.quoteId = 'quote-suzuki'
      draft.quoteCode = 'QT-2402'
      draft.quotedManDays = 2
      draft.paymentIds = ['pay-suzuki']
      draft.standards = ['QMS']
      draft.decisionDate = '2026-10-20'
      draft.auditStart = '2026-11-09'
      draft.reportSubmittedBy = ['aud-sendai']
      draft.days = [
        row('2026-11-09', 'aud-suzuki', 'member', 1, '09:00'),
        row('2026-11-09', 'aud-sendai', 'leader', 1, '09:00'),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-takahashi'
      draft.code = 'PLN-2403'
      draft.organizationId = 'org-naniwa'
      draft.quoteId = 'quote-takahashi'
      draft.quoteCode = 'QT-2403'
      draft.quotedManDays = 1
      draft.paymentIds = ['pay-takahashi']
      draft.standards = ['QMS']
      draft.decisionDate = '2026-10-15'
      draft.auditStart = '2026-11-12'
      draft.reportSubmittedBy = ['aud-takahashi']
      draft.nights = 1
      draft.days = [row('2026-11-12', 'aud-takahashi', 'leader', 1, '09:00')]
    }),
    plan((draft) => {
      draft.id = 'plan-ito'
      draft.code = 'PLN-2404'
      draft.organizationId = 'org-yokohama'
      draft.quoteId = 'quote-ito'
      draft.quoteCode = 'QT-2404'
      draft.quotedManDays = 2
      draft.paymentIds = ['pay-ito']
      draft.standards = ['EMS']
      draft.decisionDate = '2026-10-10'
      draft.auditStart = '2026-11-02'
      draft.reportSubmittedBy = ['aud-yoko-l']
      draft.days = [
        row('2026-11-02', 'aud-yoko-l', 'leader', 1, '10:00'),
        row('2026-11-02', 'aud-yoko-m', 'member', 1, '10:00'),
        row('2026-11-02', 'aud-ito', 'observer', 1, '10:00', true),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-nakamura'
      draft.code = 'PLN-2405'
      draft.organizationId = 'org-kinzoku'
      draft.quoteId = 'quote-nakamura'
      draft.quoteCode = 'QT-2405'
      draft.quotedManDays = 2
      draft.paymentIds = ['pay-nakamura']
      draft.standards = ['QMS']
      draft.decisionDate = '2026-10-18'
      draft.auditStart = '2026-11-05'
      draft.days = [
        row('2026-11-05', 'aud-nakamura', 'leader', 1, '09:00'),
        row('2026-11-05', 'aud-naka-m', 'member', 1, '09:00'),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-kobayashi'
      draft.code = 'PLN-2406'
      draft.organizationId = 'org-kyushu'
      draft.quoteId = 'quote-kobayashi'
      draft.quoteCode = 'QT-2406'
      draft.quotedManDays = 22
      draft.paymentIds = ['pay-kobayashi']
      draft.standards = ['QMS', 'EMS', 'FSMS', 'FSSC']
      draft.decisionDate = '2026-10-01'
      draft.auditStart = '2026-10-26'
      draft.onsite = false
      draft.siteLeaderAuditorId = 'aud-kobayashi'
      draft.accreditation = true
      draft.report = {
        hq: false,
        scheme: 'both',
        extraSpecs: 1,
        haviCostco: true,
      }
      draft.reportSubmittedBy = ['aud-kobayashi']
      draft.lodgingArrangedBy = 'self'
      draft.days = [
        ...['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29'].flatMap(
          (date) => [
            row(date, 'aud-kobayashi', 'leader', 1, '09:00'),
            row(date, 'aud-k4', 'member', 1, '09:00'),
            row(date, 'aud-k5', 'member', 1, '09:00'),
          ],
        ),
        ...[
          '2026-10-26',
          '2026-10-27',
          '2026-10-28',
          '2026-10-29',
          '2026-10-30',
        ].flatMap((date) => [
          row(date, 'aud-k2', 'member', 1, '09:00'),
          row(date, 'aud-k3', 'member', 1, '09:00'),
        ]),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-mold'
      draft.code = 'PLN-3301'
      draft.organizationId = 'org-mold'
      draft.quoteId = 'quote-mold'
      draft.quoteCode = 'QT-3301'
      draft.quotedManDays = 4
      draft.billingId = 'bill-mold'
      draft.billingCode = 'INV-3301'
      draft.standards = ['QMS']
      draft.decisionDate = '2026-11-02'
      draft.auditStart = '2026-11-16'
      draft.nights = 2
      draft.lodgingActualYen = 30000
      draft.reportSubmittedBy = ['aud-mold-l']
      draft.days = [
        row('2026-11-16', 'aud-mold-l', 'leader', 1, '09:00'),
        row('2026-11-17', 'aud-mold-l', 'leader', 1, '09:00'),
        row('2026-11-18', 'aud-mold-l', 'leader', 1, '09:00'),
        row('2026-11-16', 'aud-mold-m', 'member', 1, '09:00'),
        row('2026-11-17', 'aud-mold-m', 'member', 1, '09:00'),
        row('2026-11-18', 'aud-mold-m', 'member', 0.5, '09:00'),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-shizuoka'
      draft.code = 'PLN-3302'
      draft.organizationId = 'org-shizuoka'
      draft.billingId = 'bill-shizuoka'
      draft.billingCode = 'INV-3302'
      draft.standards = ['QMS']
      draft.decisionDate = '2026-11-04'
      draft.auditStart = '2026-11-18'
      draft.lodgingArrangedBy = 'fixed'
      draft.nights = 1
      draft.maintenanceStandards = 1
      draft.reportSubmittedBy = ['aud-shizuoka']
      draft.days = [
        row('2026-11-18', 'aud-shizuoka', 'leader', 1, '09:30'),
        row('2026-11-19', 'aud-shizuoka', 'leader', 1, '09:00'),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-himeji'
      draft.code = 'PLN-3303'
      draft.organizationId = 'org-himeji'
      draft.billingId = 'bill-himeji'
      draft.billingCode = 'INV-3303'
      draft.standards = ['EMS']
      draft.decisionDate = '2026-11-05'
      draft.auditStart = '2026-11-19'
      draft.lodgingArrangedBy = 'fixed'
      draft.nights = 1
      draft.taxiActualYen = 3500
      draft.maintenanceStandards = 1
      draft.reportSubmittedBy = ['aud-himeji']
      draft.days = [
        row('2026-11-19', 'aud-himeji', 'leader', 1, '09:00'),
        row('2026-11-20', 'aud-himeji', 'leader', 0.5, '09:00'),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-fresh'
      draft.code = 'PLN-3304'
      draft.organizationId = 'org-fresh'
      draft.quoteId = 'quote-fresh'
      draft.quoteCode = 'QT-3304'
      draft.quotedManDays = 2.5
      draft.billingId = 'bill-fresh'
      draft.billingCode = 'INV-3304'
      draft.stage = 'stage1'
      draft.billingStage = 'initial_stage1'
      draft.initialAudit = true
      draft.standards = ['FSSC', 'JFS-C']
      draft.decisionDate = '2026-11-06'
      draft.auditStart = '2026-11-24'
      draft.nights = 1
      draft.lodgingActualYen = 18000
      draft.maintenanceStandards = 2
      draft.certificates = { ...emptyCerts(), fsscJaEn: 1 }
      draft.reportSubmittedBy = ['aud-fresh-l']
      draft.days = [
        row('2026-11-24', 'aud-fresh-l', 'leader', 1, '09:00'),
        row('2026-11-25', 'aud-fresh-l', 'leader', 0.5, '09:00'),
        row('2026-11-24', 'aud-fresh-m', 'member', 1, '09:00'),
      ]
    }),
    plan((draft) => {
      draft.id = 'plan-chiba'
      draft.code = 'PLN-3305'
      draft.organizationId = 'org-chiba'
      draft.quoteId = 'quote-chiba'
      draft.quoteCode = 'QT-3305'
      draft.quotedManDays = 2
      draft.billingId = 'bill-chiba'
      draft.billingCode = 'INV-3305'
      draft.standards = ['QMS']
      draft.decisionDate = '2026-10-20'
      draft.auditStart = '2026-11-20'
      draft.planChange = {
        kind: 'change',
        eventOn: '2026-11-10',
        forceMajeure: false,
        travelStartedYen: 0,
      }
      draft.reportSubmittedBy = ['aud-chiba']
      draft.days = [
        row('2026-11-20', 'aud-chiba', 'leader', 1, '09:30'),
        row('2026-11-21', 'aud-chiba', 'leader', 1, '09:00'),
      ]
    }),
  ]
}

function claims(): ExpenseClaim[] {
  return [
    {
      paymentId: 'pay-sato',
      code: 'PAY-2401',
      planId: 'plan-sato',
      auditorId: 'aud-sato',
      receivedOn: '2026-11-01',
      approvedOn: '2026-11-02',
      legs: [],
      nights: [],
      lunchYen: 0,
      claimedCompensationYen: null,
    },
    {
      paymentId: 'pay-suzuki',
      code: 'PAY-2402',
      planId: 'plan-suzuki',
      auditorId: 'aud-suzuki',
      receivedOn: '2026-11-10',
      approvedOn: null,
      legs: [
        claimLeg({
          mode: 'shinkansen',
          from: '東京',
          to: '仙台',
          km: 351,
          fareYen: 28000,
          seat: 'green',
        }),
      ],
      nights: [
        {
          date: '2026-11-09',
          amountYen: 12000,
          arrangedBy: 'self',
          timing: 'pre',
          receipt: true,
          pointsYen: 0,
          breakfastYen: 0,
          postApproved: false,
          postReason: '',
        },
      ],
      lunchYen: 1500,
      claimedCompensationYen: 49000,
    },
    {
      paymentId: 'pay-takahashi',
      code: 'PAY-2403',
      planId: 'plan-takahashi',
      auditorId: 'aud-takahashi',
      receivedOn: '2026-11-13',
      approvedOn: null,
      legs: [
        claimLeg({
          mode: 'airplane',
          from: '羽田空港',
          to: '伊丹空港',
          km: 400,
          fareYen: 18000,
          receipt: true,
        }),
      ],
      nights: [
        {
          date: '2026-11-11',
          amountYen: 14000,
          arrangedBy: 'self',
          timing: 'pre',
          receipt: true,
          pointsYen: 0,
          breakfastYen: 0,
          postApproved: false,
          postReason: '',
        },
      ],
      lunchYen: 0,
      claimedCompensationYen: null,
    },
    {
      paymentId: 'pay-ito',
      code: 'PAY-2404',
      planId: 'plan-ito',
      auditorId: 'aud-ito',
      receivedOn: '2026-11-04',
      approvedOn: null,
      legs: roundTripClaim('tokyo', 'yokohama'),
      nights: [],
      lunchYen: 0,
      claimedCompensationYen: 44000,
    },
    {
      paymentId: 'pay-nakamura',
      code: 'PAY-2405',
      planId: 'plan-nakamura',
      auditorId: 'aud-nakamura',
      receivedOn: '2026-11-07',
      approvedOn: null,
      legs: roundTripClaim('tokyo', 'nagoya'),
      nights: [],
      lunchYen: 0,
      claimedCompensationYen: null,
    },
    {
      paymentId: 'pay-kobayashi',
      code: 'PAY-2406',
      planId: 'plan-kobayashi',
      auditorId: 'aud-kobayashi',
      receivedOn: '2026-11-03',
      approvedOn: '2026-11-04',
      legs: [],
      nights: [],
      lunchYen: 0,
      claimedCompensationYen: null,
    },
  ]
}

const GFSI_DAYS: GfsiDay[] = [
  { date: '2026-10-02', manDays: 1, includesFood: true, report: 'none' },
  { date: '2026-10-06', manDays: 1, includesFood: false, report: 'none' },
  { date: '2026-10-07', manDays: 1, includesFood: false, report: 'none' },
  { date: '2026-10-08', manDays: 1.5, includesFood: false, report: 'none' },
  { date: '2026-10-13', manDays: 2, includesFood: true, report: 'hq' },
  { date: '2026-10-20', manDays: 2, includesFood: true, report: 'single' },
  { date: '2026-10-27', manDays: 1.5, includesFood: true, report: 'both' },
  { date: '2026-10-28', manDays: 1, includesFood: true, report: 'none' },
]

function monthly(): MonthlyPayment {
  return {
    kind: 'monthly',
    id: 'pay-gfsi',
    code: 'PAY-2410',
    auditorName: '小林 茜',
    month: '2026-10',
    receivedOn: '2026-11-05',
    approvedOn: '2026-11-06',
    entity: 'individual',
    qualifiedInvoice: true,
    days: GFSI_DAYS,
    claimedYen: gfsiSupplement(GFSI_DAYS).total,
  }
}

export type Catalog = DerivedCatalog

export function createWorkspace(): Workspace {
  const auditors = AUDITORS.map((item) => ({ ...item }))
  const organizations = ORGS.map((item) => ({
    ...item,
    standards: [...item.standards],
  }))
  const auditPlans = plans()
  const expenseClaims = claims()
  const monthlyPayments = [monthly()]
  const workspace: Workspace = {
    auditors,
    organizations,
    plans: auditPlans,
    claims: expenseClaims,
    monthlyPayments,
    paymentOps: {
      'pay-sato': {
        status: 'approved',
        approvedOn: '2026-11-02',
        returnNote: null,
      },
      'pay-kobayashi': {
        status: 'approved',
        approvedOn: '2026-11-04',
        returnNote: null,
      },
      'pay-gfsi': {
        status: 'approved',
        approvedOn: '2026-11-06',
        returnNote: null,
      },
    },
    billingOps: {},
    events: [
      {
        id: 'ev-init-1',
        at: '2026-11-02T10:15:00',
        actor: '管理部門',
        targetType: 'payment',
        targetId: 'pay-sato',
        kind: 'approve',
        message:
          'PAY-2401 は規程額と一致しており承認済み（法人：翌月25日支払）。',
      },
      {
        id: 'ev-init-2',
        at: '2026-11-04T14:20:00',
        actor: '管理部門',
        targetType: 'payment',
        targetId: 'pay-kobayashi',
        kind: 'approve',
        message:
          'PAY-2406 は大型・複合4規格・フルリモートの規程額と一致し承認済み。',
      },
      {
        id: 'ev-init-3',
        at: '2026-11-06T11:00:00',
        actor: '管理部門',
        targetType: 'payment',
        targetId: 'pay-gfsi',
        kind: 'approve',
        message: 'PAY-2410（2026-10 GFSI 追加報酬）を集計一致で承認済み。',
      },
    ],
  }
  deriveCatalog(workspace)
  return workspace
}

export function createCatalog(): Catalog {
  return deriveCatalog(createWorkspace())
}
