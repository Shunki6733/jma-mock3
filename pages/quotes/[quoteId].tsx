import { Link } from '@void/react'
import { routeUrl } from 'void/routes'

import { CopyButton, DiffValue, Panel } from '@/components/ui'
import { formatDays, formatYen } from '@/domain/format'
import type { Props } from './[quoteId].server'

export default function QuotePage({ quote, plan, org, billing }: Props) {
  if (!quote || !org) return <p>見積が見つかりません。</p>
  const actualAmount = (code: string) =>
    billing?.lines.find((line) => line.code === code)?.amount

  const quoteSummary = [
    `御見積書 ${quote.code}（${org.name} 御中 / ${org.qscRef}）`,
    `発行日: ${quote.issuedOn} / 見積工数: ${quote.manDays}人日`,
    ...quote.lines.map(
      (line) => `・${line.label}: ${formatYen(line.amount)}（${line.note}）`,
    ),
    `税抜合計: ${formatYen(quote.subtotalYen)}`,
    `消費税(10%): ${formatYen(quote.taxYen)}`,
    `税込合計: ${formatYen(quote.totalYen)}`,
  ].join('\n')

  return (
    <div className="space-y-5">
      <Link href="/quotes" className="text-sm text-kumo-brand">
        ← 見積一覧へ
      </Link>
      <div>
        <p className="text-xs text-kumo-subtle">見積書 · {quote.code}</p>
        <h1 className="mt-1 text-2xl font-semibold">{org.name} 御中</h1>
        <p className="mt-2 text-sm text-kumo-subtle">
          発行 {quote.issuedOn} · {org.qscRef} · 対象従業員{' '}
          {org.employees.toLocaleString('ja-JP')}人
        </p>
        <p className="mt-1.5 text-sm">{org.fixedFee}</p>
        {plan ? (
          <p className="mt-2.5 text-sm">
            <Link
              href={routeUrl('/plans/[planId]', {
                params: { planId: plan.id },
              })}
              className="text-kumo-brand"
            >
              審査計画 {plan.code}
            </Link>
            <span className="text-kumo-subtle">
              {' '}
              · 見積 {formatDays(quote.manDays)} / 日程の実績{' '}
              {formatDays(plan.actualManDays)}
            </span>
          </p>
        ) : null}
      </div>

      <Panel
        title="見積明細と実績請求案の比較"
        action={<CopyButton text={quoteSummary} label="見積要約をコピー" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-kumo-subtle">
                <th className="py-2 pr-3 font-medium">項目</th>
                <th className="py-2 pr-3 text-right font-medium">見積</th>
                <th className="py-2 pr-3 text-right font-medium">
                  実績の請求案
                </th>
                <th className="py-2 text-right font-medium">差額</th>
              </tr>
            </thead>
            <tbody>
              {quote.lines.map((line) => {
                const actual = actualAmount(line.code)
                const diff = actual === undefined ? null : actual - line.amount
                return (
                  <tr
                    key={line.code}
                    className={
                      diff !== null && diff !== 0
                        ? 'border-t border-kumo-line bg-amber-50/40 dark:bg-amber-950/15'
                        : 'border-t border-kumo-line'
                    }
                  >
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{line.label}</p>
                      <p className="text-xs text-kumo-subtle">
                        {line.clause} · {line.note}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-right align-top tabular-nums">
                      {formatYen(line.amount)}
                    </td>
                    <td className="py-2.5 pr-3 text-right align-top tabular-nums">
                      {actual === undefined ? '—' : formatYen(actual)}
                    </td>
                    <td className="py-2.5 text-right align-top">
                      {diff === null ? (
                        <span className="text-xs text-kumo-subtle">—</span>
                      ) : (
                        <DiffValue amount={diff} />
                      )}
                    </td>
                  </tr>
                )
              })}
              {billing?.lines
                .filter(
                  (line) =>
                    !quote.lines.some((item) => item.code === line.code),
                )
                .map((line) => (
                  <tr
                    key={line.code}
                    className="border-t border-kumo-line bg-amber-50/40 dark:bg-amber-950/15"
                  >
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{line.label}</p>
                      <p className="text-xs text-kumo-subtle">
                        見積のあとで発生 · {line.note}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-right align-top">—</td>
                    <td className="py-2.5 pr-3 text-right align-top tabular-nums">
                      {formatYen(line.amount)}
                    </td>
                    <td className="py-2.5 text-right align-top">
                      <DiffValue amount={line.amount} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md bg-kumo-tint px-3 py-2">
            <p className="text-xs text-kumo-subtle">見積 税抜</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">
              {formatYen(quote.subtotalYen)}
            </p>
          </div>
          <div className="rounded-md bg-kumo-tint px-3 py-2">
            <p className="text-xs text-kumo-subtle">消費税</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">
              {formatYen(quote.taxYen)}
            </p>
          </div>
          <div className="rounded-md bg-kumo-tint px-3 py-2">
            <p className="text-xs text-kumo-subtle">見積 税込</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">
              {formatYen(quote.totalYen)}
            </p>
          </div>
        </div>
        {billing ? (
          <p className="mt-3 text-sm">
            <Link
              href={routeUrl('/billings/[billingId]', {
                params: { billingId: billing.id },
              })}
              className="font-medium text-kumo-brand"
            >
              請求案 {billing.code}（税込 {formatYen(billing.totalYen)}）を開く
              →
            </Link>
          </p>
        ) : (
          <p className="mt-3 text-sm text-kumo-subtle">
            この見積に対応する審査後の請求案は、まだありません。
          </p>
        )}
      </Panel>
    </div>
  )
}
