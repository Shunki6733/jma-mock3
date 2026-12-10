import { describe, expect, it } from 'vite-plus/test'

import {
  expenseAmount,
  registrationBasic,
  scheduleFee,
  settleBilling,
} from '@/domain/billing'
import { personalEffort, stageManDays, teamHeadcount } from '@/domain/documents'
import {
  compensationTotal,
  consumptionAdjustment,
  dailyRate,
  gfsiSupplement,
  largeAllowance,
  settleAudit,
  settleMonthly,
  standardCount,
  teamLeaderAllowance,
  withholdingTax,
} from '@/domain/compensation'
import {
  departsBefore0630,
  earliestDeparture,
  paymentDue,
} from '@/domain/dates'
import { originStationId, quoteRoute } from '@/domain/route'
import { createCatalog, createWorkspace } from '@/domain/seed'
import type { AuditPayment, MonthlyPayment } from '@/domain/types'
import {
  applyWorkspaceCommand,
  buildBillingsCsv,
  buildPaymentsCsv,
  deriveCatalog,
} from '@/domain/workspace'

function sample(): AuditPayment {
  return {
    kind: 'audit',
    id: 't',
    code: 'T',
    auditorName: '試験',
    homeStationId: 'tokyo',
    organizationName: '試験組織',
    orgStationId: 'nagoya',
    receivedOn: '2026-11-01',
    approvedOn: '2026-11-02',
    entity: 'corporation',
    qualifiedInvoice: true,
    role: 'leader',
    memberRateDespiteLeader: false,
    pairedEvaluator: false,
    standards: ['QMS'],
    manDays: 1,
    cancelledManDays: 0,
    teamHeadcount: 1,
    stage: 'surveillance',
    initialAudit: false,
    largeManDays: 1,
    siteLeader: false,
    fullRemote: false,
    accreditation: false,
    report: null,
    reportSubmitted: true,
    auditStart: '09:00',
    onsite: true,
    taxiAllowanceYen: 0,
    legs: [],
    nights: [],
    lunchYen: 0,
    claimedCompensationYen: 0,
  }
}

function close(patch: (input: AuditPayment) => void): AuditPayment {
  const input = sample()
  patch(input)
  input.claimedCompensationYen = compensationTotal(input)
  return input
}

describe('経路', () => {
  it('同じ駅は 0 円', () => {
    const quote = quoteRoute('nagoya', 'nagoya')
    expect(quote.found).toBe(true)
    expect(quote.roundTripFare).toBe(0)
  })

  it('50km 未満の大宮は在来線だけで往復する', () => {
    const quote = quoteRoute('tokyo', 'omiya')
    expect(quote.legs.every((leg) => leg.mode !== 'shinkansen')).toBe(true)
    expect(quote.oneWayKm).toBeLessThan(50)
    expect(quote.roundTripFare).toBe(quote.oneWayFare * 2)
  })

  it('名古屋は新幹線の往復で、往復割引はつかない', () => {
    const quote = quoteRoute('tokyo', 'nagoya')
    expect(quote.oneWayFare).toBe(11090)
    expect(quote.roundTripDiscount).toBe(false)
    expect(quote.roundTripFare).toBe(22180)
  })

  it('広島は鉄道 601km 以上なので往復割引', () => {
    const quote = quoteRoute('tokyo', 'hiroshima')
    expect(quote.roundTripDiscount).toBe(true)
    expect(quote.roundTripFare).toBe(Math.round(19080 * 1.8))
  })

  it('横浜から大阪の規程経路に 700km 未満の飛行機は入らない', () => {
    const quote = quoteRoute('yokohama', 'osaka')
    expect(quote.airplaneKm).toBe(0)
    expect(quote.found).toBe(true)
  })

  it('札幌は 700km 以上の航空区間を使う', () => {
    const quote = quoteRoute('sapporo', 'tokyo')
    expect(quote.airplaneKm).toBeGreaterThanOrEqual(700)
  })

  it('関西2府4県だけ大阪駅起点', () => {
    expect(originStationId('兵庫県')).toBe('osaka')
    expect(originStationId('大阪府')).toBe('osaka')
    expect(originStationId('愛知県')).toBe('kamiyacho')
    expect(originStationId('北海道')).toBe('kamiyacho')
  })
})

describe('AA405 報酬', () => {
  it('規格数と役割で日当が変わる。FSSC 単独と JFS-C 単独は複合2規格', () => {
    expect(standardCount(['QMS'])).toBe(1)
    expect(standardCount(['FSSC'])).toBe(2)
    expect(standardCount(['JFS-C'])).toBe(2)
    expect(standardCount(['QMS', 'EMS', 'FSMS', 'ISMS'])).toBe(4)
    expect(dailyRate('leader', ['QMS'], false)).toBe(49000)
    expect(dailyRate('member', ['QMS'], false)).toBe(44000)
    expect(dailyRate('leader', ['FSSC'], false)).toBe(52000)
    expect(dailyRate('member', ['JFS-C'], false)).toBe(47000)
    expect(dailyRate('leader', ['QMS', 'EMS', 'FSMS', 'FSSC'], false)).toBe(
      60000,
    )
    expect(dailyRate('leader', ['QMS'], true)).toBe(44000)
    expect(dailyRate('observer', ['QMS'], false)).toBe(0)
    expect(dailyRate('technical_expert', ['QMS'], false)).toBe(33000)
  })

  it('リーダー手当はオブザーバーを人数に含める', () => {
    expect(teamLeaderAllowance(1)).toBe(19000)
    expect(teamLeaderAllowance(3)).toBe(28000)
    expect(teamLeaderAllowance(5)).toBe(38000)
  })

  it('大型手当はこの段階の総工数だけを見る', () => {
    expect(largeAllowance(14.9)).toBe(0)
    expect(largeAllowance(15)).toBe(50000)
    expect(largeAllowance(20)).toBe(75000)
    expect(largeAllowance(30)).toBe(100000)
  })

  it('当日全部中止は日当と手当を半額にする', () => {
    const input = close((draft) => {
      draft.cancelledManDays = 1
    })
    expect(compensationTotal(input)).toBe(24500 + 9500)
  })

  it('一部中止でも審査が残れば手当は満額', () => {
    const input = close((draft) => {
      draft.manDays = 2
      draft.cancelledManDays = 1
    })
    expect(compensationTotal(input)).toBe(73500 + 19000)
  })

  it('リーダーウィットネスが混在する複合はメンバー日当とリーダー手当だけ', () => {
    const input = close((draft) => {
      draft.standards = ['QMS', 'EMS']
      draft.memberRateDespiteLeader = true
      draft.initialAudit = true
      draft.stage = 'stage2'
      draft.largeManDays = 22
      draft.teamHeadcount = 3
    })
    const codes = settleAudit(input).lines.map((item) => item.code)
    expect(codes).toContain('leader')
    expect(codes).not.toContain('composite')
    expect(codes).not.toContain('initial')
    expect(codes).not.toContain('large')
    expect(settleAudit(input).expectedCompensationYen).toBe(47000 + 28000)
  })

  it('6:30 ちょうどに間に合う出発は宿泊対象外', () => {
    expect(departsBefore0630(120, '09:00')).toBe(false)
    expect(departsBefore0630(121, '09:00')).toBe(true)
  })

  it('グリーン車・昼食・役割違い・不要な前泊は差戻し', () => {
    const input = close((draft) => {
      draft.role = 'member'
      draft.teamHeadcount = 2
      draft.orgStationId = 'sendai'
      draft.lunchYen = 1500
      draft.claimedCompensationYen = 49000
      draft.legs = [
        {
          mode: 'shinkansen',
          from: '東京',
          to: '仙台',
          km: 351,
          fareYen: 28000,
          seat: 'green',
          ticketKind: 'normal',
          receipt: false,
          pointsYen: 0,
          approved: false,
          reason: '',
          jClassMargin: false,
          rentalReady: false,
        },
      ]
      draft.nights = [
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
      ]
    })
    input.claimedCompensationYen = 49000
    const settled = settleAudit(input)
    expect(settled.verdict).toBe('reject')
    expect(settled.payableNow).toBe(false)
    const codes = settled.findings.map((item) => item.code)
    expect(codes).toEqual(
      expect.arrayContaining(['green', 'lunch', 'lodging-rule', 'reward-gap']),
    )
  })

  it('700km 未満の飛行機は事前了承がなければ払わない', () => {
    const input = close((draft) => {
      draft.homeStationId = 'yokohama'
      draft.orgStationId = 'osaka'
      draft.legs = [
        {
          mode: 'airplane',
          from: '羽田空港',
          to: '伊丹空港',
          km: 400,
          fareYen: 18000,
          seat: 'none',
          ticketKind: 'normal',
          receipt: true,
          pointsYen: 0,
          approved: false,
          reason: '',
          jClassMargin: false,
          rentalReady: false,
        },
      ]
    })
    const settled = settleAudit(input)
    expect(settled.findings.some((item) => item.code === 'short-flight')).toBe(
      true,
    )
    expect(settled.travelPayableYen).toBe(0)
    expect(settled.travelExpectedYen).toBeGreaterThan(0)
  })

  it('合理的経路を超える請求は規程額で頭打ち', () => {
    const input = close((draft) => {
      draft.legs = [
        {
          mode: 'shinkansen',
          from: '東京',
          to: '名古屋',
          km: 366,
          fareYen: 30000,
          seat: 'ordinary',
          ticketKind: 'normal',
          receipt: false,
          pointsYen: 0,
          approved: false,
          reason: '',
          jClassMargin: false,
          rentalReady: false,
        },
      ]
    })
    const settled = settleAudit(input)
    expect(settled.verdict).toBe('review')
    expect(settled.travelPayableYen).toBe(22180)
    expect(settled.payableNow).toBe(true)
  })

  it('ポイント充当分は請求から外す', () => {
    const quote = quoteRoute('tokyo', 'nagoya')
    const input = close((draft) => {
      draft.legs = [
        {
          mode: 'shinkansen',
          from: '東京',
          to: '名古屋',
          km: 366,
          fareYen: quote.roundTripFare,
          seat: 'ordinary',
          ticketKind: 'normal',
          receipt: false,
          pointsYen: 1000,
          approved: false,
          reason: '',
          jClassMargin: false,
          rentalReady: false,
        },
      ]
    })
    const settled = settleAudit(input)
    expect(settled.travelPayableYen).toBe(quote.roundTripFare - 1000)
    expect(settled.findings.some((item) => item.code === 'points')).toBe(true)
  })

  it('自家用車は払わない', () => {
    const input = close((draft) => {
      draft.legs = [
        {
          mode: 'private_car',
          from: '自宅',
          to: '組織',
          km: 80,
          fareYen: 4000,
          seat: 'none',
          ticketKind: 'normal',
          receipt: true,
          pointsYen: 0,
          approved: true,
          reason: '部門長承認',
          jClassMargin: false,
          rentalReady: false,
        },
      ]
    })
    const settled = settleAudit(input)
    expect(settled.verdict).toBe('reject')
    expect(settled.travelPayableYen).toBe(0)
  })

  it('リーダーは報告書類がなければ承認しない', () => {
    const input = close((draft) => {
      draft.reportSubmitted = false
      draft.approvedOn = null
    })
    const settled = settleAudit(input)
    expect(settled.verdict).toBe('hold')
    expect(settled.payableNow).toBe(false)
    expect(settled.dueOn).toBeNull()
  })

  it('メンバーは報告書類がなくても止めない', () => {
    const input = close((draft) => {
      draft.role = 'member'
      draft.reportSubmitted = false
      draft.homeStationId = 'nagoya'
      draft.orgStationId = 'nagoya'
    })
    expect(settleAudit(input).verdict).toBe('match')
  })

  it('インボイスと源泉', () => {
    expect(consumptionAdjustment('2026-09-30', false)).toEqual({
      rate: 0.08,
      label: '経過措置',
    })
    expect(consumptionAdjustment('2026-10-01', false).rate).toBe(0.07)
    expect(consumptionAdjustment('2026-11-22', false).rate).toBe(0.07)
    expect(consumptionAdjustment('2028-10-01', false).rate).toBe(0.05)
    expect(consumptionAdjustment('2031-10-01', false).rate).toBe(0)
    expect(consumptionAdjustment('2026-11-22', true).rate).toBe(0.1)
    expect(withholdingTax(1_000_000)).toBe(102_100)
    expect(withholdingTax(1_100_000)).toBe(122_520)
    const individual = close((draft) => {
      draft.entity = 'individual'
      draft.qualifiedInvoice = false
      draft.receivedOn = '2026-11-22'
      draft.homeStationId = 'nagoya'
      draft.orgStationId = 'nagoya'
    })
    const settled = settleAudit(individual)
    expect(settled.adjustmentYen).toBe(Math.floor(68000 * 0.07))
    expect(settled.withholdingYen).toBe(withholdingTax(68000))
    const company = close((draft) => {
      draft.homeStationId = 'nagoya'
      draft.orgStationId = 'nagoya'
    })
    expect(settleAudit(company).withholdingYen).toBe(0)
  })

  it('支払日は個人が1ヶ月、法人は翌月25日の営業日', () => {
    expect(paymentDue('2026-10-20', 'individual')).toBe('2026-11-20')
    expect(paymentDue('2026-10-20', 'corporation')).toBe('2026-11-25')
    expect(paymentDue('2026-09-15', 'corporation')).toBe('2026-10-26')
  })

  it('GFSI は月間 10.0 人日超過と報告書 3 件で加算する', () => {
    const days = [
      { date: '2026-10-02', manDays: 1, includesFood: true, report: 'none' },
      { date: '2026-10-06', manDays: 1, includesFood: false, report: 'none' },
      { date: '2026-10-07', manDays: 1, includesFood: false, report: 'none' },
      { date: '2026-10-08', manDays: 1.5, includesFood: false, report: 'none' },
      { date: '2026-10-13', manDays: 2, includesFood: true, report: 'hq' },
      { date: '2026-10-20', manDays: 2, includesFood: true, report: 'single' },
      { date: '2026-10-27', manDays: 1.5, includesFood: true, report: 'both' },
      { date: '2026-10-28', manDays: 1, includesFood: true, report: 'none' },
    ] as const
    const bonus = gfsiSupplement(days)
    expect(bonus.monthManDays).toBe(11)
    expect(bonus.foodManDays).toBe(7.5)
    expect(bonus.dayBonus).toBe(75000)
    expect(bonus.reportBonus).toBe(70000)
    const under = gfsiSupplement([
      { date: '2026-10-01', manDays: 10, includesFood: true, report: 'hq' },
    ])
    expect(under.dayBonus).toBe(0)
    expect(under.reportBonus).toBe(0)
  })
})

describe('AA402 請求', () => {
  it('審査登録基本料の境界', () => {
    expect(registrationBasic(99)).toBe(50000)
    expect(registrationBasic(100)).toBe(100000)
    expect(registrationBasic(500)).toBe(200000)
    expect(registrationBasic(1000)).toBe(300000)
    expect(registrationBasic(2000)).toBe(400000)
    expect(registrationBasic(4000)).toBe(450000)
    expect(registrationBasic(8000)).toBeNull()
  })

  it('食品の諸経費表と、日程変更・中止の手数料', () => {
    expect(expenseAmount('initial_stage1', ['FSSC', 'JFS-C'], 1).amount).toBe(
      300000,
    )
    expect(expenseAmount('initial_stage2', ['FSSC', 'JFS-C'], 1).amount).toBe(
      380000,
    )
    expect(expenseAmount('surveillance', ['FSMS', 'FSSC'], 1).amount).toBe(
      280000,
    )
    expect(expenseAmount('special', ['QMS', 'EMS'], 1).amount).toBe(400000)
    const auditFee = 160000
    expect(
      scheduleFee({
        kind: 'change',
        auditStart: '2026-11-20',
        eventOn: '2026-11-06',
        auditFee,
        forceMajeure: false,
        travelStartedYen: 0,
      }).amount,
    ).toBe(0)
    expect(
      scheduleFee({
        kind: 'change',
        auditStart: '2026-11-20',
        eventOn: '2026-11-07',
        auditFee,
        forceMajeure: false,
        travelStartedYen: 0,
      }).amount,
    ).toBe(80000)
    expect(
      scheduleFee({
        kind: 'change',
        auditStart: '2026-11-20',
        eventOn: '2026-11-19',
        auditFee,
        forceMajeure: false,
        travelStartedYen: 4000,
      }).amount,
    ).toBe(164000)
    expect(
      scheduleFee({
        kind: 'change',
        auditStart: '2026-11-20',
        eventOn: '2026-11-19',
        auditFee,
        forceMajeure: true,
        travelStartedYen: 4000,
      }).amount,
    ).toBe(0)
    expect(
      scheduleFee({
        kind: 'cancel',
        auditStart: '2026-11-20',
        eventOn: '2026-10-06',
        auditFee,
        forceMajeure: false,
        travelStartedYen: 0,
      }).amount,
    ).toBe(0)
    expect(
      scheduleFee({
        kind: 'cancel',
        auditStart: '2026-11-20',
        eventOn: '2026-10-07',
        auditFee,
        forceMajeure: false,
        travelStartedYen: 0,
      }).amount,
    ).toBe(auditFee)
  })
})

describe('カタログ', () => {
  const catalog = createCatalog()

  function audit(id: string): AuditPayment {
    const found = catalog.payments.find((item) => item.id === id)
    if (!found || found.kind !== 'audit') throw new Error(id)
    return found
  }

  function billing(id: string) {
    const found = catalog.billings.find((item) => item.id === id)
    if (!found) throw new Error(id)
    return settleBilling(found)
  }

  it('現地リーダーの複合初回は規程額と一致し、法人の支払日が付く', () => {
    const settled = settleAudit(audit('pay-sato'))
    expect(settled.verdict).toBe('match')
    expect(settled.expectedCompensationYen).toBe(179000)
    expect(settled.netYen).toBe(196900)
    expect(settled.dueOn).toBe('2026-12-25')
  })

  it('サンプルの不一致は差戻し、報告未提出は承認待ち', () => {
    expect(settleAudit(audit('pay-suzuki')).verdict).toBe('reject')
    expect(settleAudit(audit('pay-takahashi')).verdict).toBe('reject')
    expect(settleAudit(audit('pay-ito')).verdict).toBe('reject')
    expect(settleAudit(audit('pay-ito')).expectedCompensationYen).toBe(0)
    expect(settleAudit(audit('pay-nakamura')).verdict).toBe('hold')
  })

  it('大型・複合4規格・サイト・報告書・認定・リモートを積み上げる', () => {
    const settled = settleAudit(audit('pay-kobayashi'))
    expect(settled.verdict).toBe('match')
    expect(settled.expectedCompensationYen).toBe(635000)
    expect(settled.travelPayableYen).toBe(0)
    expect(settled.withholdingYen).toBe(withholdingTax(635000))
  })

  it('10月の GFSI 追加報酬は請求と一致', () => {
    const found = catalog.payments.find((item) => item.id === 'pay-gfsi')
    if (!found || found.kind !== 'monthly') throw new Error('gfsi')
    const settled = settleMonthly(found)
    expect(settled.verdict).toBe('match')
    expect(settled.expectedCompensationYen).toBe(145000)
  })

  it('見積工数の差、定額の起点、食品の初回、変更手数料', () => {
    const mold = billing('bill-mold')
    expect(mold.verdict).toBe('review')
    expect(mold.manDay.feeDelta).toBe(240000)
    expect(mold.originStationId).toBe('kamiyacho')
    const shizuoka = billing('bill-shizuoka')
    expect(shizuoka.verdict).toBe('match')
    expect(shizuoka.lines.find((item) => item.code === 'lodging')?.amount).toBe(
      6800,
    )
    const himeji = billing('bill-himeji')
    expect(himeji.originStationId).toBe('osaka')
    expect(himeji.lines.find((item) => item.code === 'taxi')?.amount).toBe(3500)
    expect(himeji.lines.find((item) => item.code === 'lodging')?.amount).toBe(
      6800,
    )
    const fresh = billing('bill-fresh')
    expect(fresh.verdict).toBe('match')
    expect(fresh.lines.find((item) => item.code === 'basic')?.amount).toBe(
      100000,
    )
    expect(fresh.lines.find((item) => item.code === 'expense')?.amount).toBe(
      300000,
    )
    const chiba = billing('bill-chiba')
    expect(chiba.lines.find((item) => item.code === 'penalty')?.amount).toBe(
      160000,
    )
    expect(chiba.lines.some((item) => item.code === 'lodging')).toBe(false)
    expect(chiba.findings.some((item) => item.code === 'no-lodging')).toBe(true)
    expect(chiba.findings.some((item) => item.code === 'quote-line')).toBe(true)
  })

  it('工数は審査計画の日程から取り、見積は別の工数で発行する', () => {
    const sato = catalog.plans.find((item) => item.id === 'plan-sato')
    const mold = catalog.plans.find((item) => item.id === 'plan-mold')
    const quote = catalog.quotes.find((item) => item.id === 'quote-mold')
    if (!sato || !mold || !quote) throw new Error('文書がない')
    expect(personalEffort(sato, 'aud-sato').manDays).toBe(2)
    expect(teamHeadcount(sato)).toBe(3)
    expect(stageManDays(sato)).toBe(4)
    expect(sato.quotedManDays).toBe(stageManDays(sato))
    expect(stageManDays(mold)).toBe(5.5)
    expect(quote.manDays).toBe(4)
    expect(quote.lines.find((line) => line.code === 'audit')?.amount).toBe(
      640000,
    )
    expect(catalog.quotes.some((item) => item.planId === 'plan-shizuoka')).toBe(
      false,
    )
    const chibaQuote = catalog.quotes.find((item) => item.id === 'quote-chiba')
    expect(chibaQuote?.lines.some((line) => line.code === 'penalty')).toBe(
      false,
    )
  })
})

describe('月次の型', () => {
  it('請求が集計と違えば差戻し', () => {
    const input: MonthlyPayment = {
      kind: 'monthly',
      id: 'm',
      code: 'M',
      auditorName: '試験',
      month: '2026-10',
      receivedOn: '2026-11-05',
      approvedOn: null,
      entity: 'corporation',
      qualifiedInvoice: true,
      days: [
        { date: '2026-10-01', manDays: 11, includesFood: true, report: 'none' },
      ],
      claimedYen: 1,
    }
    expect(settleMonthly(input).verdict).toBe('reject')
  })
})

describe('業務ワークフロー・計画連動・CSV', () => {
  it('逆算出発時刻を開始30分前から計算する', () => {
    expect(earliestDeparture(120, '09:00')).toBe('06:30')
    expect(earliestDeparture(121, '09:00')).toBe('06:29')
  })

  it('報告書提出確認で承認待ちが解除され、支払承認できる', () => {
    let ws = createWorkspace()
    const before = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-nakamura',
    )
    expect(before?.verdict).toBe('hold')
    expect(before?.payableNow).toBe(false)

    ws = applyWorkspaceCommand(
      ws,
      {
        type: 'confirmReport',
        paymentId: 'pay-nakamura',
        actor: 'テスト担当',
      },
      createWorkspace,
    )
    const afterReport = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-nakamura',
    )
    expect(afterReport?.verdict).toBe('match')
    expect(afterReport?.payableNow).toBe(true)

    ws = applyWorkspaceCommand(
      ws,
      {
        type: 'approvePayment',
        paymentId: 'pay-nakamura',
        actor: 'テスト担当',
      },
      createWorkspace,
    )
    const approved = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-nakamura',
    )
    expect(approved?.workflow).toBe('approved')
    expect(approved?.dueOn).not.toBeNull()
  })

  it('差戻し後に訂正再提出を受けると規程額と一致し承認可能になる', () => {
    let ws = createWorkspace()
    ws = applyWorkspaceCommand(
      ws,
      {
        type: 'returnPayment',
        paymentId: 'pay-suzuki',
        note: 'グリーン車と昼食を修正してください',
        actor: 'テスト担当',
      },
      createWorkspace,
    )
    const returned = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-suzuki',
    )
    expect(returned?.workflow).toBe('returned')

    ws = applyWorkspaceCommand(
      ws,
      {
        type: 'acceptCorrectedClaim',
        paymentId: 'pay-suzuki',
        actor: 'テスト担当',
      },
      createWorkspace,
    )
    const corrected = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-suzuki',
    )
    expect(corrected?.verdict).toBe('match')
    expect(corrected?.payableNow).toBe(true)
    expect(corrected?.workflow).toBe('open')
  })

  it('700km 未満の航空機を事前了承にすると経路指摘が解消する', () => {
    let ws = createWorkspace()
    ws = applyWorkspaceCommand(
      ws,
      {
        type: 'approveShortFlight',
        paymentId: 'pay-takahashi',
        reason: '早朝移動のため事前了承済み',
        actor: 'テスト担当',
      },
      createWorkspace,
    )
    const updated = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-takahashi',
    )
    expect(updated?.findings.some((item) => item.code === 'short-flight')).toBe(
      false,
    )
    expect(updated?.travelPayableYen).toBeGreaterThan(0)
  })

  it('一括承認・一括確定は条件を満たす未処理案件のみ処理する', () => {
    let ws = createWorkspace()
    ws = applyWorkspaceCommand(
      ws,
      { type: 'bulkApprovePayments', actor: 'テスト担当' },
      createWorkspace,
    )
    const payments = deriveCatalog(ws).settledPayments
    // pay-sato, pay-kobayashi, pay-gfsi は元々 approved、その他未処理で payableNow な案件はない
    expect(payments.filter((item) => item.workflow === 'approved').length).toBe(
      3,
    )

    ws = applyWorkspaceCommand(
      ws,
      { type: 'bulkConfirmBillings', actor: 'テスト担当' },
      createWorkspace,
    )
    const billings = deriveCatalog(ws).settledBillings
    expect(billings.find((item) => item.id === 'bill-shizuoka')?.workflow).toBe(
      'confirmed',
    )
    expect(billings.find((item) => item.id === 'bill-mold')?.workflow).toBe(
      'draft',
    )
  })

  it('審査計画の当日中止切替で連動する支払報酬が半額に再計算される', () => {
    let ws = createWorkspace()
    const before = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-sato',
    )
    expect(before?.expectedCompensationYen).toBe(179000)

    ws = applyWorkspaceCommand(
      ws,
      {
        type: 'toggleDayCancelled',
        planId: 'plan-sato',
        dayIndex: 0,
        actor: 'テスト担当',
      },
      createWorkspace,
    )
    const after = deriveCatalog(ws).settledPayments.find(
      (item) => item.id === 'pay-sato',
    )
    expect(after?.expectedCompensationYen).toBe(179000 - 26000)
  })

  it('CSV 出力はヘッダーと全件行を含む', () => {
    const catalog = deriveCatalog(createWorkspace())
    const payCsv = buildPaymentsCsv(catalog.settledPayments)
    const billCsv = buildBillingsCsv(catalog.settledBillings)
    expect(payCsv.startsWith('\uFEFF')).toBe(true)
    expect(payCsv.split('\n').length).toBe(catalog.settledPayments.length + 1)
    expect(billCsv.split('\n').length).toBe(catalog.settledBillings.length + 1)
  })
})
