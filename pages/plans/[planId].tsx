import { Badge, Button } from '@cloudflare/kumo'
import { action, Link } from '@void/react'
import { useState } from 'react'
import { routeUrl } from 'void/routes'

import { Panel, Timeline, VerdictBadge } from '@/components/ui'
import { formatDays, formatYen } from '@/domain/format'
import type { Props } from './[planId].server'

export default function PlanPage({
  plan,
  org,
  quote,
  billing,
  routes,
  events,
}: Props) {
  const [busy, setBusy] = useState(false)

  if (!plan || !org) return <p>審査計画が見つかりません。</p>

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
      <Link href="/plans" className="text-sm text-kumo-brand">
        ← 審査計画一覧へ
      </Link>
      <div>
        <p className="text-xs text-kumo-subtle">
          審査計画 · {plan.code} · {org.qscRef}
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{org.name}</h1>
        <p className="mt-1.5 text-sm text-kumo-subtle">
          {plan.standards.join('・')} · 開始 {plan.auditStart} · 判定日{' '}
          {plan.decisionDate}
        </p>
        <p className="mt-1.5 text-sm">{org.fixedFee}</p>
        <p className="mt-2 text-sm tabular-nums">
          日程の合計工数{' '}
          <span className="font-semibold">{formatDays(plan.manDays)}</span> ·
          チーム {plan.team}人
          {plan.quotedManDays === null
            ? ' · 見積なし（定額）'
            : ` · 見積 ${formatDays(plan.quotedManDays)}`}
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {quote ? (
          <Link
            href={routeUrl('/quotes/[quoteId]', {
              params: { quoteId: quote.id },
            })}
            className="rounded-lg border border-kumo-line bg-kumo-base p-3 hover:border-kumo-brand"
          >
            <p className="text-xs text-kumo-subtle">連動する見積書</p>
            <p className="mt-1 text-sm font-semibold">{quote.code}</p>
            <p className="mt-1 text-sm tabular-nums text-kumo-subtle">
              税込 {formatYen(quote.totalYen)}
            </p>
          </Link>
        ) : null}

        {billing ? (
          <Link
            href={routeUrl('/billings/[billingId]', {
              params: { billingId: billing.id },
            })}
            className="rounded-lg border border-kumo-line bg-kumo-base p-3 hover:border-kumo-brand"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-kumo-subtle">連動する請求案</p>
              <VerdictBadge verdict={billing.verdict} />
            </div>
            <p className="mt-1 text-sm font-semibold">{billing.code}</p>
            <p className="mt-1 text-sm tabular-nums">
              税込 {formatYen(billing.totalYen)}
            </p>
          </Link>
        ) : null}

        {plan.payments.map((payment) => (
          <Link
            key={payment.id}
            href={routeUrl('/payments/[paymentId]', {
              params: { paymentId: payment.id },
            })}
            className="rounded-lg border border-kumo-line bg-kumo-base p-3 hover:border-kumo-brand"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-kumo-subtle">連動する支払</p>
              <VerdictBadge verdict={payment.verdict} />
            </div>
            <p className="mt-1 text-sm font-semibold">
              {payment.code} · {payment.title}
            </p>
            <p className="mt-1 text-sm tabular-nums">
              報酬規程 {formatYen(payment.expectedCompensationYen)}（振込提案{' '}
              {formatYen(payment.netYen)}）
            </p>
          </Link>
        ))}
      </div>

      <Panel title="日程（工数・当日中止を変更すると支払・請求に即連動）">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-kumo-subtle">
                <th className="py-2 pr-3 font-medium">日付</th>
                <th className="py-2 pr-3 font-medium">審査員</th>
                <th className="py-2 pr-3 font-medium">役割</th>
                <th className="py-2 pr-3 font-medium">開始</th>
                <th className="py-2 pr-3 font-medium">工数</th>
                <th className="py-2 font-medium">実績変更</th>
              </tr>
            </thead>
            <tbody>
              {plan.rows.map((row) => (
                <tr
                  key={`${row.index}-${row.date}-${row.auditorName}`}
                  className={
                    row.cancelled
                      ? 'border-t border-kumo-line bg-amber-50/40 dark:bg-amber-950/15'
                      : 'border-t border-kumo-line'
                  }
                >
                  <td className="py-2.5 pr-3 tabular-nums">{row.date}</td>
                  <td className="py-2.5 pr-3 font-medium">{row.auditorName}</td>
                  <td className="py-2.5 pr-3">
                    {row.role}
                    {row.offEffort ? ' · 工数外' : ''}
                    {row.cancelled ? (
                      <span className="ml-2">
                        <Badge variant="warning">当日中止（半額）</Badge>
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">{row.start}</td>
                  <td className="py-2.5 pr-3 tabular-nums">
                    {row.offEffort ? '対象外' : formatDays(row.manDays)}
                  </td>
                  <td className="py-2.5">
                    {row.offEffort ? (
                      <span className="text-xs text-kumo-subtle">—</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy || row.manDays <= 0.5}
                          onClick={() =>
                            void runAction(() =>
                              action('/plans/[planId]?adjustManDays', {
                                params: { planId: plan.id },
                                data: {
                                  dayIndex: row.index,
                                  delta: -0.5,
                                  actor: '計画部門',
                                },
                                preserveScroll: true,
                              }),
                            )
                          }
                        >
                          −0.5
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy || row.manDays >= 2}
                          onClick={() =>
                            void runAction(() =>
                              action('/plans/[planId]?adjustManDays', {
                                params: { planId: plan.id },
                                data: {
                                  dayIndex: row.index,
                                  delta: 0.5,
                                  actor: '計画部門',
                                },
                                preserveScroll: true,
                              }),
                            )
                          }
                        >
                          +0.5
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            void runAction(() =>
                              action('/plans/[planId]?toggleCancelled', {
                                params: { planId: plan.id },
                                data: {
                                  dayIndex: row.index,
                                  actor: '計画部門',
                                },
                                preserveScroll: true,
                              }),
                            )
                          }
                        >
                          {row.cancelled ? '実施に戻す' : '当日中止'}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="審査指示">
          <p className="text-sm leading-6">{plan.instruction}</p>
        </Panel>

        {routes.length > 0 ? (
          <Panel title="自宅から組織最寄りまでの規程経路">
            <ul className="space-y-2 text-sm tabular-nums">
              {routes.map((route) => (
                <li key={route.auditorName}>
                  {route.auditorName} · {route.from} → {route.to} · 片道{' '}
                  {route.minutes}分 / {route.km}km · 往復{' '}
                  {formatYen(route.roundTripFare)}
                  {route.discount ? '（往復割引）' : ''}
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>

      {events.length > 0 ? (
        <Panel title="計画の変更履歴">
          <Timeline events={events} />
        </Panel>
      ) : null}
    </div>
  )
}
