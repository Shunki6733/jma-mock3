import { Banner, Button, Input } from '@cloudflare/kumo'
import { CheckCircle, PaperPlaneTilt } from '@phosphor-icons/react'
import { action, Form, Link, useForm } from '@void/react'
import { useState } from 'react'
import { routeUrl } from 'void/routes'

import {
  BillingWorkflowBadge,
  CopyButton,
  DiffValue,
  Findings,
  Meta,
  Panel,
  Timeline,
  VerdictBadge,
} from '@/components/ui'
import { formatDate } from '@/domain/dates'
import { formatDays, formatYen, MODE_LABEL } from '@/domain/format'
import type { Props } from './[billingId].server'

export default function BillingPage({ billing, plan, quote, events }: Props) {
  const [busy, setBusy] = useState(false)

  const confirmForm = useForm(
    '/billings/[billingId]?confirm',
    {
      actor: '管理部門',
      note:
        billing?.manDay.delta && billing.manDay.delta !== 0
          ? `実績工数（${billing.manDay.actual}人日）での請求を営業・組織合意済`
          : '',
    },
    {
      params: { billingId: billing?.id ?? '' },
      preserveScroll: true,
    },
  )

  const expenseForm = useForm(
    '/billings/[billingId]?updateExpenses',
    {
      actor: '管理部門',
      lodgingActualYen: String(plan?.lodgingActualYen ?? 0),
      taxiActualYen: String(plan?.taxiActualYen ?? 0),
    },
    {
      params: { billingId: billing?.id ?? '' },
      preserveScroll: true,
    },
  )

  if (!billing) return <p>請求案件が見つかりません。</p>

  const manDay = billing.manDay
  const hasQuote = billing.quotedLines !== null
  const quotedMap = new Map(
    (billing.quotedLines ?? []).map((item) => [item.code, item]),
  )
  const actualMap = new Map(billing.lines.map((item) => [item.code, item]))
  const allCodes = [
    ...billing.lines.map((item) => item.code),
    ...(billing.quotedLines ?? [])
      .filter((item) => !actualMap.has(item.code))
      .map((item) => item.code),
  ]

  const summaryText = [
    `請求書案 ${billing.code}（${billing.title} 御中 / ${billing.qscRef}）`,
    ...billing.lines.map(
      (line) => `・${line.label}: ${formatYen(line.amount)}（${line.note}）`,
    ),
    `税抜合計: ${formatYen(billing.subtotalYen)}`,
    `消費税(10%): ${formatYen(billing.taxYen)}`,
    `税込合計: ${formatYen(billing.totalYen)}`,
  ].join('\n')

  const runAction = async (task: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await task()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/" className="text-sm text-kumo-brand">
        ← 照合ボードへ
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-kumo-subtle">
            {billing.code} · {billing.qscRef} · 判定日{' '}
            {formatDate(billing.decisionDate)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold">{billing.title}</h1>
          <p className="mt-1 text-sm text-kumo-subtle">{billing.subtitle}</p>
          <Meta items={billing.meta} />
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            {plan ? (
              <Link
                href={routeUrl('/plans/[planId]', {
                  params: { planId: plan.id },
                })}
                className="text-kumo-brand"
              >
                審査計画 {plan.code}
              </Link>
            ) : null}
            {quote ? (
              <Link
                href={routeUrl('/quotes/[quoteId]', {
                  params: { quoteId: quote.id },
                })}
                className="text-kumo-brand"
              >
                見積 {quote.code}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VerdictBadge verdict={billing.verdict} />
          <BillingWorkflowBadge status={billing.workflow} />
        </div>
      </div>

      {billing.workflow === 'invoiced' ? (
        <Banner
          variant="default"
          description={`請求書を発行済みです（発行日 ${billing.invoicedOn ? formatDate(billing.invoicedOn) : '—'}・税込 ${formatYen(billing.totalYen)}）。`}
        />
      ) : billing.workflow === 'confirmed' ? (
        <Banner
          variant="default"
          description={`請求を確定しました（確定日 ${billing.confirmedOn ? formatDate(billing.confirmedOn) : '—'}${billing.note ? `・${billing.note}` : ''}）。請求書を発行できます。`}
        />
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]">
        <div className="space-y-5">
          <Panel
            title="請求明細（見積との行ごと突合）"
            action={<CopyButton text={summaryText} label="明細コピー" />}
          >
            <div className="mb-3 rounded-md bg-kumo-elevated/50 px-3 py-2 text-sm">
              {manDay.quoted === null ? (
                <p>
                  見積不要（定額組織）。QSC 契約と日程実績{' '}
                  <span className="font-semibold">
                    {formatDays(manDay.actual)}
                  </span>{' '}
                  から請求明細を自動生成しています。
                </p>
              ) : (
                <p>
                  基本計画書（見積）{' '}
                  <span className="font-semibold">
                    {formatDays(manDay.quoted)}
                  </span>{' '}
                  ／ 実績{' '}
                  <span className="font-semibold">
                    {formatDays(manDay.actual)}
                  </span>
                  {manDay.feeDelta !== null && manDay.feeDelta !== 0 ? (
                    <span className="ml-2 font-medium text-amber-700 dark:text-amber-400">
                      審査料差額 <DiffValue amount={manDay.feeDelta} />
                    </span>
                  ) : (
                    <span className="ml-2 text-xs text-kumo-subtle">
                      （工数一致）
                    </span>
                  )}
                </p>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-kumo-subtle">
                    <th className="py-2 pr-3 font-medium">項目</th>
                    {hasQuote ? (
                      <th className="py-2 pr-3 text-right font-medium">見積</th>
                    ) : null}
                    <th className="py-2 pr-3 text-right font-medium">請求案</th>
                    {hasQuote ? (
                      <th className="py-2 text-right font-medium">差額</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {allCodes.map((code) => {
                    const actual = actualMap.get(code)
                    const quoted = quotedMap.get(code)
                    const label = actual?.label ?? quoted?.label ?? code
                    const clause = actual?.clause ?? quoted?.clause ?? ''
                    const note = actual?.note ?? quoted?.note ?? ''
                    const actualYen = actual?.amount ?? 0
                    const quotedYen = quoted?.amount ?? 0
                    const diff = actualYen - quotedYen
                    return (
                      <tr
                        key={code}
                        className={
                          hasQuote && diff !== 0
                            ? 'border-t border-kumo-line bg-amber-50/50 dark:bg-amber-950/15'
                            : 'border-t border-kumo-line'
                        }
                      >
                        <td className="py-2.5 pr-3">
                          <p className="font-medium">{label}</p>
                          <p className="text-xs text-kumo-subtle">
                            {clause} · {note}
                          </p>
                        </td>
                        {hasQuote ? (
                          <td className="py-2.5 pr-3 text-right align-top tabular-nums">
                            {quoted ? formatYen(quoted.amount) : '—'}
                          </td>
                        ) : null}
                        <td className="py-2.5 pr-3 text-right align-top font-medium tabular-nums">
                          {actual ? formatYen(actual.amount) : '—'}
                        </td>
                        {hasQuote ? (
                          <td className="py-2.5 text-right align-top">
                            <DiffValue amount={diff} />
                          </td>
                        ) : null}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-md bg-kumo-tint px-3 py-2">
                <p className="text-xs text-kumo-subtle">税抜合計</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatYen(billing.subtotalYen)}
                </p>
              </div>
              <div className="rounded-md bg-kumo-tint px-3 py-2">
                <p className="text-xs text-kumo-subtle">消費税 10%</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatYen(billing.taxYen)}
                </p>
              </div>
              <div className="rounded-md bg-kumo-brand/10 px-3 py-2 ring-1 ring-kumo-brand/30">
                <p className="text-xs text-kumo-subtle">税込請求額</p>
                <p className="mt-1 text-base font-semibold tabular-nums text-kumo-brand">
                  {formatYen(billing.totalYen)}
                </p>
              </div>
            </div>
          </Panel>

          <Panel title={`起点 ${billing.originName} からの経路（AA402 III）`}>
            {billing.route.legs.length === 0 ? (
              <p className="text-sm">起点と最寄り駅が同じです。</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {billing.route.legs.map((leg) => (
                  <li
                    key={`${leg.fromId}-${leg.toId}-${leg.mode}`}
                    className="tabular-nums"
                  >
                    {leg.fromName} → {leg.toName} · {MODE_LABEL[leg.mode]} ·{' '}
                    {leg.km}km · {leg.minutes}分 · {formatYen(leg.fare)}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs leading-5 text-kumo-subtle">
              片道 {billing.route.oneWayKm}km / {billing.route.oneWayMinutes}
              分。往復 {formatYen(billing.route.roundTripFare)}
              {billing.route.roundTripDiscount ? '（往復割引適用）' : ''}
              。50km 以上で宿泊費、徒歩 1.2km 以上でタクシー実費を計上します。
            </p>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="オペレーション">
            <div className="space-y-4">
              <div className="rounded-md bg-kumo-tint px-3 py-2.5 text-sm">
                <p className="text-xs text-kumo-subtle">次のアクション</p>
                <p className="mt-0.5 font-semibold text-kumo-brand">
                  {billing.nextAction}
                </p>
              </div>

              {billing.workflow === 'draft' && billing.verdict !== 'reject' ? (
                <Form
                  form={confirmForm}
                  className="space-y-3 rounded-md border border-kumo-line p-3"
                >
                  <p className="text-sm font-medium">請求内容の確定</p>
                  <Input
                    label="担当者"
                    value={confirmForm.data.actor}
                    onChange={(event) =>
                      confirmForm.setData('actor', event.target.value)
                    }
                  />
                  <Input
                    label="確認メモ（増工数合意・備考など）"
                    placeholder="例：営業担当経由で増工数の請求合意済み"
                    value={confirmForm.data.note}
                    onChange={(event) =>
                      confirmForm.setData('note', event.target.value)
                    }
                  />
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={confirmForm.pending}
                    icon={<CheckCircle size={16} />}
                  >
                    {formatYen(billing.totalYen)} で請求確定
                  </Button>
                </Form>
              ) : null}

              {billing.workflow === 'confirmed' ? (
                <Button
                  className="w-full"
                  disabled={busy}
                  icon={<PaperPlaneTilt size={16} />}
                  onClick={() =>
                    void runAction(() =>
                      action('/billings/[billingId]?issue', {
                        params: { billingId: billing.id },
                        data: { actor: '管理部門' },
                        preserveScroll: true,
                      }),
                    )
                  }
                >
                  請求書を発行済みにする
                </Button>
              ) : null}

              {plan && billing.workflow !== 'invoiced' ? (
                <Form
                  form={expenseForm}
                  className="space-y-3 border-t border-kumo-line pt-4"
                >
                  <p className="text-sm font-medium">
                    実費（宿泊・タクシー）の調整
                  </p>
                  <p className="text-xs text-kumo-subtle">
                    実費精算の領収書到着後に金額を更新すると、税抜・消費税・見積差分が再計算されます。
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="宿泊実費（円）"
                      type="number"
                      min={0}
                      value={expenseForm.data.lodgingActualYen}
                      onChange={(event) =>
                        expenseForm.setData(
                          'lodgingActualYen',
                          event.target.value,
                        )
                      }
                    />
                    <Input
                      label="タクシー実費（円）"
                      type="number"
                      min={0}
                      value={expenseForm.data.taxiActualYen}
                      onChange={(event) =>
                        expenseForm.setData('taxiActualYen', event.target.value)
                      }
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={expenseForm.pending}
                  >
                    実費を更新して再計算
                  </Button>
                </Form>
              ) : null}
            </div>
          </Panel>

          <Panel title={`自動照合の指摘（${billing.findings.length}件）`}>
            <Findings findings={billing.findings} />
          </Panel>

          <Panel title="操作履歴">
            <Timeline events={events} />
          </Panel>
        </div>
      </div>
    </div>
  )
}
