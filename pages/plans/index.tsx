import { Badge, Input } from '@cloudflare/kumo'
import { Link } from '@void/react'
import { useMemo, useState } from 'react'
import { routeUrl } from 'void/routes'

import { formatDays } from '@/domain/format'
import type { Props } from './index.server'

export default function PlanIndexPage({ plans }: Props) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return plans
    return plans.filter((plan) =>
      `${plan.code} ${plan.orgName} ${plan.qscRef} ${plan.standards.join(' ')}`
        .toLowerCase()
        .includes(q),
    )
  }, [plans, query])

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">審査計画</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-kumo-subtle">
            審査指示と日程です。一人あたりの工数は本人の行を合計し、チーム人数はオブザーバーを含みます。
            詳細画面から日程工数や当日中止を変更すると、連動する支払・請求が即時再計算されます。
          </p>
        </div>
        <Input
          placeholder="計画番号・組織名・規格で検索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-64"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {filtered.map((plan) => {
          const hasDelta =
            plan.quotedManDays !== null && plan.manDays !== plan.quotedManDays
          return (
            <Link
              key={plan.id}
              href={routeUrl('/plans/[planId]', {
                params: { planId: plan.id },
              })}
              className="rounded-lg border border-kumo-line bg-kumo-base p-4 transition-colors hover:border-kumo-brand"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-kumo-subtle">
                    {plan.code} · {plan.qscRef}
                  </p>
                  <p className="mt-0.5 font-semibold">{plan.orgName}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {hasDelta ? (
                    <Badge variant="beta">見積工数差あり</Badge>
                  ) : null}
                  {plan.cancelledCount > 0 ? (
                    <Badge variant="destructive">
                      当日中止 {plan.cancelledCount}行
                    </Badge>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-sm">
                開始 {plan.auditStart} · {formatDays(plan.manDays)} ·{' '}
                {plan.team}人{plan.onsite ? ' · 現地' : ' · フルリモート'}
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-kumo-subtle">
                <span>
                  {plan.quotedManDays === null
                    ? '見積なし（定額）'
                    : `見積 ${formatDays(plan.quotedManDays)}`}
                </span>
                <span>{plan.standards.join(' / ')}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
