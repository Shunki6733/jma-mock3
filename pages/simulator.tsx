import { Badge, Input, Select } from '@cloudflare/kumo'
import { useMemo, useState } from 'react'

import { Panel } from '@/components/ui'
import { settleBilling } from '@/domain/billing'
import { compensationTotal, settleAudit } from '@/domain/compensation'
import { emptyCerts } from '@/domain/documents'
import { formatYen, MODE_LABEL, ROLE_LABEL } from '@/domain/format'
import { PREFECTURE_OPTIONS, STATION_OPTIONS } from '@/domain/route'
import {
  APP_TODAY,
  PAY_ROLES,
  STANDARDS,
  type AuditPayment,
  type BillingCase,
  type BillingStage,
  type EntityKind,
  type PayRole,
  type StandardCode,
} from '@/domain/types'

type Mode = 'aa405' | 'aa402'

const ENTITY_OPTIONS: Array<{ value: EntityKind; label: string }> = [
  { value: 'individual', label: '個人（源泉 10.21%）' },
  { value: 'corporation', label: '法人（源泉なし）' },
]

const BILLING_STAGES: Array<{ value: BillingStage; label: string }> = [
  { value: 'initial_stage1', label: '初回・第1段階' },
  { value: 'initial_stage2', label: '初回・第2段階' },
  { value: 'surveillance', label: 'サーベイランス' },
  { value: 'renewal', label: '更新' },
  { value: 'special', label: '特別審査' },
]

export default function SimulatorPage() {
  const [mode, setMode] = useState<Mode>('aa405')

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">規程シミュレーター</h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-kumo-subtle">
          審査員や営業からの事前問い合わせに対して、AA405（報酬・旅費・6:30宿泊判定・源泉・インボイス経過措置）と
          AA402（審査料・起点別交通費・定額宿泊・キャンセル料）を即座に試算できます。
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMode('aa405')}
          className={
            mode === 'aa405'
              ? 'rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white'
              : 'rounded-md bg-kumo-base px-4 py-2 text-sm font-medium ring-1 ring-kumo-line hover:ring-kumo-brand'
          }
        >
          審査員支払・旅費・宿泊（AA405）
        </button>
        <button
          type="button"
          onClick={() => setMode('aa402')}
          className={
            mode === 'aa402'
              ? 'rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white'
              : 'rounded-md bg-kumo-base px-4 py-2 text-sm font-medium ring-1 ring-kumo-line hover:ring-kumo-brand'
          }
        >
          受審組織請求・旅費（AA402）
        </button>
      </div>

      {mode === 'aa405' ? <PaymentSimulator /> : <BillingSimulator />}
    </section>
  )
}

function PaymentSimulator() {
  const [role, setRole] = useState<PayRole>('leader')
  const [standards, setStandards] = useState<StandardCode[]>(['QMS', 'EMS'])
  const [manDays, setManDays] = useState('2')
  const [teamHeadcount, setTeamHeadcount] = useState('3')
  const [largeManDays, setLargeManDays] = useState('4')
  const [entity, setEntity] = useState<EntityKind>('individual')
  const [qualifiedInvoice, setQualifiedInvoice] = useState(false)
  const [onsite, setOnsite] = useState(true)
  const [homeStationId, setHomeStationId] = useState('tokyo')
  const [orgStationId, setOrgStationId] = useState('sendai')
  const [auditStart, setAuditStart] = useState('09:00')
  const [initialStage2, setInitialStage2] = useState(false)
  const [accreditation, setAccreditation] = useState(false)

  const toggleStandard = (code: StandardCode) => {
    setStandards((current) => {
      if (current.includes(code)) {
        return current.length > 1
          ? current.filter((item) => item !== code)
          : current
      }
      return [...current, code]
    })
  }

  const settled = useMemo(() => {
    const days = Math.max(0.5, Number(manDays) || 1)
    const head = Math.max(1, Math.round(Number(teamHeadcount) || 1))
    const large = Math.max(days, Number(largeManDays) || days)
    const draft: AuditPayment = {
      kind: 'audit',
      id: 'sim',
      code: 'SIM-405',
      auditorName: '試算',
      homeStationId,
      organizationName: '試算組織',
      orgStationId,
      receivedOn: APP_TODAY,
      approvedOn: APP_TODAY,
      entity,
      qualifiedInvoice,
      role,
      memberRateDespiteLeader: false,
      pairedEvaluator: false,
      standards,
      manDays: days,
      cancelledManDays: 0,
      teamHeadcount: head,
      stage: initialStage2 ? 'stage2' : 'surveillance',
      initialAudit: initialStage2,
      largeManDays: large,
      siteLeader: false,
      fullRemote: !onsite,
      accreditation,
      report: null,
      reportSubmitted: true,
      auditStart,
      onsite,
      taxiAllowanceYen: 0,
      legs: [],
      nights: [],
      lunchYen: 0,
      claimedCompensationYen: 0,
    }
    draft.claimedCompensationYen = compensationTotal(draft)
    return settleAudit(draft)
  }, [
    role,
    standards,
    manDays,
    teamHeadcount,
    largeManDays,
    entity,
    qualifiedInvoice,
    onsite,
    homeStationId,
    orgStationId,
    auditStart,
    initialStage2,
    accreditation,
  ])

  const stationItems = STATION_OPTIONS.map((station) => ({
    value: station.id,
    label: `${station.name}（${station.prefecture}）`,
  }))

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Panel title="条件入力（AA405 版30）">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="役割"
              className="w-full"
              value={role}
              onValueChange={(value) => {
                if (value) setRole(value)
              }}
              items={PAY_ROLES.map((item) => ({
                value: item,
                label: ROLE_LABEL[item],
              }))}
            />
            <Select
              label="契約区分"
              className="w-full"
              value={entity}
              onValueChange={(value) => {
                if (value) setEntity(value)
              }}
              items={ENTITY_OPTIONS}
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-kumo-subtle">
              規格（複数選択で複合審査）
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STANDARDS.map((code) => {
                const active = standards.includes(code)
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleStandard(code)}
                    className={
                      active
                        ? 'rounded-md bg-kumo-brand px-2.5 py-1 text-xs font-medium text-white'
                        : 'rounded-md bg-kumo-tint px-2.5 py-1 text-xs font-medium text-kumo-default'
                    }
                  >
                    {code}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="本人審査工数（人日）"
              type="number"
              step="0.5"
              min="0.5"
              value={manDays}
              onChange={(event) => setManDays(event.target.value)}
            />
            <Input
              label="チーム人数（オブザ含）"
              type="number"
              min="1"
              value={teamHeadcount}
              onChange={(event) => setTeamHeadcount(event.target.value)}
            />
            <Input
              label="段階総工数（大型判定）"
              type="number"
              step="0.5"
              min="0.5"
              value={largeManDays}
              onChange={(event) => setLargeManDays(event.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="自宅最寄り駅"
              className="w-full"
              value={homeStationId}
              onValueChange={(value) => {
                if (value) setHomeStationId(value)
              }}
              items={stationItems}
            />
            <Select
              label="組織最寄り駅"
              className="w-full"
              value={orgStationId}
              onValueChange={(value) => {
                if (value) setOrgStationId(value)
              }}
              items={stationItems}
            />
            <Input
              label="審査開始時刻"
              type="time"
              value={auditStart}
              onChange={(event) => setAuditStart(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={qualifiedInvoice}
                onChange={(event) => setQualifiedInvoice(event.target.checked)}
              />
              インボイス登録（10% / 未登録は7%経過措置）
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={onsite}
                onChange={(event) => setOnsite(event.target.checked)}
              />
              現地審査（外すとフルリモート手当）
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={initialStage2}
                onChange={(event) => setInitialStage2(event.target.checked)}
              />
              初回第2段階（加算）
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={accreditation}
                onChange={(event) => setAccreditation(event.target.checked)}
              />
              認定立会審査（+30,000円）
            </label>
          </div>
        </div>
      </Panel>

      <div className="space-y-4">
        <Panel title="試算結果">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryBox
              label="報酬・手当（税抜）"
              value={formatYen(settled.expectedCompensationYen)}
            />
            <SummaryBox
              label={`${settled.adjustmentLabel}（${Math.round(settled.adjustmentRate * 100)}%）`}
              value={formatYen(settled.adjustmentYen)}
            />
            <SummaryBox
              label="源泉徴収"
              value={formatYen(settled.withholdingYen)}
            />
            <SummaryBox
              label="手取り（旅費除く）"
              value={formatYen(
                settled.expectedCompensationYen +
                  settled.adjustmentYen -
                  settled.withholdingYen,
              )}
              highlight
            />
          </div>

          <ul className="mt-4 divide-y divide-kumo-line">
            {settled.lines.length === 0 ? (
              <li className="py-2 text-sm text-kumo-subtle">
                報酬対象外（交通・宿泊実費のみ）
              </li>
            ) : (
              settled.lines.map((line) => (
                <li
                  key={line.code}
                  className="flex items-start justify-between gap-3 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium">{line.label}</p>
                    <p className="text-xs text-kumo-subtle">
                      {line.clause} · {line.note}
                    </p>
                  </div>
                  <p className="font-medium tabular-nums">
                    {formatYen(line.amount)}
                  </p>
                </li>
              ))
            )}
          </ul>
        </Panel>

        {settled.route ? (
          <Panel
            title="規程経路・宿泊可否（6:30基準）"
            action={
              settled.departureTime ? (
                <Badge variant={settled.stayRuleAllowed ? 'info' : 'secondary'}>
                  逆算出発 {settled.departureTime} →{' '}
                  {settled.stayRuleAllowed ? '前泊対象' : '宿泊対象外'}
                </Badge>
              ) : null
            }
          >
            <p className="text-sm tabular-nums">
              片道 {settled.route.oneWayKm}km / {settled.route.oneWayMinutes}分
              · 往復規程額{' '}
              <span className="font-semibold">
                {formatYen(settled.route.roundTripFare)}
              </span>
              {settled.route.roundTripDiscount ? '（往復割引適用）' : ''}
            </p>
            {settled.route.legs.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-kumo-subtle tabular-nums">
                {settled.route.legs.map((leg) => (
                  <li key={`${leg.fromId}-${leg.toId}-${leg.mode}`}>
                    {leg.fromName} → {leg.toName}（{MODE_LABEL[leg.mode]} ·{' '}
                    {leg.km}km · {leg.minutes}分 · {formatYen(leg.fare)}）
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
        ) : null}
      </div>
    </div>
  )
}

function BillingSimulator() {
  const [prefecture, setPrefecture] = useState('兵庫県')
  const [stationId, setStationId] = useState('himeji')
  const [stage, setStage] = useState<BillingStage>('surveillance')
  const [standards, setStandards] = useState<StandardCode[]>(['QMS'])
  const [manDays, setManDays] = useState('2')
  const [headcount, setHeadcount] = useState('1')
  const [nights, setNights] = useState('1')
  const [employees, setEmployees] = useState('180')
  const [singleSiteFixed, setSingleSiteFixed] = useState(true)
  const [alreadyHasOtherMs, setAlreadyHasOtherMs] = useState(false)
  const [siteWalkKm, setSiteWalkKm] = useState('1.5')
  const [taxiActualYen, setTaxiActualYen] = useState('3500')

  const toggleStandard = (code: StandardCode) => {
    setStandards((current) => {
      if (current.includes(code)) {
        return current.length > 1
          ? current.filter((item) => item !== code)
          : current
      }
      return [...current, code]
    })
  }

  const settled = useMemo(() => {
    const input: BillingCase = {
      id: 'sim-bill',
      code: 'SIM-402',
      organizationName: '試算組織',
      qscRef: 'QSC-SIM',
      mode: singleSiteFixed ? 'fixed' : 'quote',
      prefecture,
      stationId,
      siteWalkKm: Number(siteWalkKm) || 0,
      employees: Math.max(1, Math.round(Number(employees) || 1)),
      alreadyHasOtherMs,
      standards,
      sites: 1,
      stage,
      manDays: Math.max(0.5, Number(manDays) || 1),
      quotedManDays: singleSiteFixed
        ? null
        : Math.max(0.5, Number(manDays) || 1),
      headcount: Math.max(1, Math.round(Number(headcount) || 1)),
      nights: Math.max(0, Math.round(Number(nights) || 0)),
      singleSiteFixed,
      lodgingActualYen: 14000 * Math.max(0, Math.round(Number(nights) || 0)),
      taxiActualYen: Math.max(0, Math.round(Number(taxiActualYen) || 0)),
      decisionDate: APP_TODAY,
      auditStart: '2026-12-10',
      planChange: null,
      certificates: emptyCerts(),
      maintenanceStandards: stage === 'surveillance' ? standards.length : 0,
      quotedLines: null,
    }
    return settleBilling(input)
  }, [
    prefecture,
    stationId,
    stage,
    standards,
    manDays,
    headcount,
    nights,
    employees,
    singleSiteFixed,
    alreadyHasOtherMs,
    siteWalkKm,
    taxiActualYen,
  ])

  const stationItems = STATION_OPTIONS.map((station) => ({
    value: station.id,
    label: `${station.name}（${station.prefecture}）`,
  }))

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Panel title="条件入力（AA402 版30）">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="主幹事業所の都道府県（起点判定）"
              className="w-full"
              value={prefecture}
              onValueChange={(value) => {
                if (value) setPrefecture(value)
              }}
              items={PREFECTURE_OPTIONS.map((item) => ({
                value: item,
                label: item,
              }))}
            />
            <Select
              label="組織最寄り駅"
              className="w-full"
              value={stationId}
              onValueChange={(value) => {
                if (value) setStationId(value)
              }}
              items={stationItems}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="審査種別"
              className="w-full"
              value={stage}
              onValueChange={(value) => {
                if (value) setStage(value)
              }}
              items={BILLING_STAGES}
            />
            <Input
              label="対象従業員数（初回基本料）"
              type="number"
              min="1"
              value={employees}
              onChange={(event) => setEmployees(event.target.value)}
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-kumo-subtle">規格</p>
            <div className="flex flex-wrap gap-1.5">
              {STANDARDS.map((code) => {
                const active = standards.includes(code)
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleStandard(code)}
                    className={
                      active
                        ? 'rounded-md bg-kumo-brand px-2.5 py-1 text-xs font-medium text-white'
                        : 'rounded-md bg-kumo-tint px-2.5 py-1 text-xs font-medium text-kumo-default'
                    }
                  >
                    {code}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="審査工数（人日）"
              type="number"
              step="0.5"
              min="0.5"
              value={manDays}
              onChange={(event) => setManDays(event.target.value)}
            />
            <Input
              label="審査員人数"
              type="number"
              min="1"
              value={headcount}
              onChange={(event) => setHeadcount(event.target.value)}
            />
            <Input
              label="宿泊数（泊）"
              type="number"
              min="0"
              value={nights}
              onChange={(event) => setNights(event.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="駅から組織の距離（km・1.2km以上でタクシー）"
              type="number"
              step="0.1"
              min="0"
              value={siteWalkKm}
              onChange={(event) => setSiteWalkKm(event.target.value)}
            />
            <Input
              label="タクシー実費（円）"
              type="number"
              min="0"
              value={taxiActualYen}
              onChange={(event) => setTaxiActualYen(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={singleSiteFixed}
                onChange={(event) => setSingleSiteFixed(event.target.checked)}
              />
              シングルサイト定額（B：宿泊 6,800円/泊）
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={alreadyHasOtherMs}
                onChange={(event) => setAlreadyHasOtherMs(event.target.checked)}
              />
              他 MS 既契約あり（初回基本料免除）
            </label>
          </div>
        </div>
      </Panel>

      <div className="space-y-4">
        <Panel
          title="請求試算結果"
          action={<Badge variant="info">起点：{settled.originName}駅</Badge>}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryBox label="税抜" value={formatYen(settled.subtotalYen)} />
            <SummaryBox label="消費税 10%" value={formatYen(settled.taxYen)} />
            <SummaryBox
              label="税込合計"
              value={formatYen(settled.totalYen)}
              highlight
            />
          </div>

          <ul className="mt-4 divide-y divide-kumo-line">
            {settled.lines.map((line) => (
              <li
                key={line.code}
                className="flex items-start justify-between gap-3 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium">{line.label}</p>
                  <p className="text-xs text-kumo-subtle">
                    {line.clause} · {line.note}
                  </p>
                </div>
                <p className="font-medium tabular-nums">
                  {formatYen(line.amount)}
                </p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={`起点 ${settled.originName} からの経路判定`}>
          <p className="text-sm tabular-nums">
            片道 {settled.route.oneWayKm}km / {settled.route.oneWayMinutes}分 ·
            1人往復{' '}
            <span className="font-semibold">
              {formatYen(settled.route.roundTripFare)}
            </span>
            {settled.route.roundTripDiscount ? '（往復割引適用）' : ''}
            {settled.route.oneWayKm >= 50
              ? ' · 50km以上のため宿泊請求対象'
              : ' · 50km未満のため宿泊請求なし'}
          </p>
        </Panel>
      </div>
    </div>
  )
}

function SummaryBox({
  label,
  value,
  highlight = false,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div
      className={
        highlight
          ? 'rounded-md bg-kumo-brand/10 px-3 py-2 ring-1 ring-kumo-brand/30'
          : 'rounded-md bg-kumo-tint px-3 py-2'
      }
    >
      <p className="text-xs text-kumo-subtle">{label}</p>
      <p
        className={
          highlight
            ? 'mt-1 text-base font-semibold tabular-nums text-kumo-brand'
            : 'mt-1 text-sm font-semibold tabular-nums'
        }
      >
        {value}
      </p>
    </div>
  )
}
