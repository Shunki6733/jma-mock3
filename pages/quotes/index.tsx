import { Badge, Input } from '@cloudflare/kumo'
import { Link } from '@void/react'
import { useMemo, useState } from 'react'
import { routeUrl } from 'void/routes'

import { DiffValue } from '@/components/ui'
import { formatDays, formatYen } from '@/domain/format'
import type { Props } from './index.server'

export default function QuoteIndexPage({ quotes }: Props) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return quotes
    return quotes.filter((quote) =>
      `${quote.code} ${quote.orgName} ${quote.qscRef} ${quote.planCode}`
        .toLowerCase()
        .includes(q),
    )
  }, [quotes, query])

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">見積</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-kumo-subtle">
            基本計画の工数で AA402
            から発行した見積書です。審査後の請求は、同じ計算を実績工数でやり直して見積の行と突き合わせます。定額を承諾した組織（B）には見積を出しません。
          </p>
        </div>
        <Input
          placeholder="見積番号・組織名・計画番号で検索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-64"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {filtered.map((quote) => {
          const delta =
            quote.actualTotalYen !== null
              ? quote.actualTotalYen - quote.totalYen
              : 0
          return (
            <Link
              key={quote.id}
              href={routeUrl('/quotes/[quoteId]', {
                params: { quoteId: quote.id },
              })}
              className="rounded-lg border border-kumo-line bg-kumo-base p-4 transition-colors hover:border-kumo-brand"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-kumo-subtle">
                    {quote.code} · {quote.qscRef}
                  </p>
                  <p className="mt-0.5 font-semibold">{quote.orgName}</p>
                </div>
                {delta !== 0 ? (
                  <Badge variant="beta">実績との差分あり</Badge>
                ) : (
                  <Badge variant="info">見積一致</Badge>
                )}
              </div>
              <p className="mt-2 text-sm">
                見積 {formatDays(quote.manDays)}
                {quote.actualManDays === null
                  ? ''
                  : ` · 計画実績 ${formatDays(quote.actualManDays)}`}
              </p>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm tabular-nums">
                <span>見積税込 {formatYen(quote.totalYen)}</span>
                {quote.actualTotalYen !== null ? (
                  <span className="text-xs text-kumo-subtle">
                    請求案 {formatYen(quote.actualTotalYen)}（
                    <DiffValue amount={delta} />）
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-kumo-subtle">{quote.planCode}</p>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
