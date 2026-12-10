import { Button, Input } from '@cloudflare/kumo'
import {
  CheckCircle,
  DownloadSimple,
  MagnifyingGlass,
} from '@phosphor-icons/react'
import { action, Link } from '@void/react'
import { useMemo, useState } from 'react'
import { routeUrl } from 'void/routes'

import {
  BillingWorkflowBadge,
  DiffValue,
  Meta,
  Panel,
  PaymentWorkflowBadge,
  Timeline,
  VerdictBadge,
} from '@/components/ui'
import { formatDate } from '@/domain/dates'
import { formatDays, formatYen, verdictRank } from '@/domain/format'
import type { SettledBilling, SettledPayment } from '@/domain/types'
import type { Props } from './index.server'

type FilterKey = 'all' | 'attention' | 'ready' | 'done'

function headline(item: SettledPayment): string {
  const gap = item.findings.find((finding) => finding.severity !== 'info')
  return gap?.message ?? '規程額と請求が一致しています。'
}

function billingHeadline(item: SettledBilling): string {
  const gap = item.findings.find((finding) => finding.severity !== 'info')
  return gap?.message ?? '見積・規程と一致しています。'
}

function isPaymentAttention(item: SettledPayment): boolean {
  return item.workflow !== 'approved' && item.verdict !== 'match'
}

function isPaymentReady(item: SettledPayment): boolean {
  return item.workflow === 'open' && item.verdict === 'match'
}

function isBillingAttention(item: SettledBilling): boolean {
  return item.workflow === 'draft' && item.verdict !== 'match'
}

function isBillingReady(item: SettledBilling): boolean {
  return item.workflow === 'draft' && item.verdict === 'match'
}

function matchesQuery(fields: readonly string[], query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return fields.some((field) => field.toLowerCase().includes(q))
}

export default function BoardPage({ payments, billings, recentEvents }: Props) {
  const [filter, setFilter] = useState<FilterKey>('all')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const attentionCount =
    payments.filter(isPaymentAttention).length +
    billings.filter(isBillingAttention).length
  const readyPayments = payments.filter(isPaymentReady)
  const readyBillings = billings.filter(isBillingReady)
  const readyCount = readyPayments.length + readyBillings.length
  const approvedPayments = payments.filter(
    (item) => item.workflow === 'approved',
  )
  const approvedNetTotal = approvedPayments.reduce(
    (sum, item) => sum + item.netYen,
    0,
  )
  const approvedWithholdingTotal = approvedPayments.reduce(
    (sum, item) => sum + item.withholdingYen,
    0,
  )
  const confirmedBillings = billings.filter((item) => item.workflow !== 'draft')
  const confirmedBillingTotal = confirmedBillings.reduce(
    (sum, item) => sum + item.totalYen,
    0,
  )
  const totalBillingAll = billings.reduce((sum, item) => sum + item.totalYen, 0)

  const filteredPayments = useMemo(
    () =>
      payments
        .filter((item) => {
          if (filter === 'attention') return isPaymentAttention(item)
          if (filter === 'ready') return isPaymentReady(item)
          if (filter === 'done') return item.workflow === 'approved'
          return true
        })
        .filter((item) =>
          matchesQuery(
            [item.code, item.title, item.subtitle, ...item.meta],
            query,
          ),
        )
        .toSorted(
          (left, right) =>
            Number(left.workflow === 'approved') -
              Number(right.workflow === 'approved') ||
            verdictRank(left.verdict) - verdictRank(right.verdict) ||
            left.code.localeCompare(right.code),
        ),
    [payments, filter, query],
  )

  const filteredBillings = useMemo(
    () =>
      billings
        .filter((item) => {
          if (filter === 'attention') return isBillingAttention(item)
          if (filter === 'ready') return isBillingReady(item)
          if (filter === 'done') return item.workflow !== 'draft'
          return true
        })
        .filter((item) =>
          matchesQuery(
            [item.code, item.title, item.subtitle, item.qscRef, ...item.meta],
            query,
          ),
        )
        .toSorted(
          (left, right) =>
            Number(left.workflow !== 'draft') -
              Number(right.workflow !== 'draft') ||
            verdictRank(left.verdict) - verdictRank(right.verdict) ||
            left.code.localeCompare(right.code),
        ),
    [billings, filter, query],
  )

  const runBatch = async (key: string, task: () => Promise<unknown>) => {
    setBusy(key)
    try {
      await task()
    } finally {
      setBusy(null)
    }
  }

  const filterTabs: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: 'すべて', count: payments.length + billings.length },
    { key: 'attention', label: '要対応', count: attentionCount },
    { key: 'ready', label: '一括処理可', count: readyCount },
    {
      key: 'done',
      label: '承認・確定済',
      count: approvedPayments.length + confirmedBillings.length,
    },
  ]

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">照合ボード</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-kumo-subtle">
            審査計画・見積と提出請求を AA405 / AA402
            で自動突合します。要対応の案件から確認し、一致した案件は一括承認・確定して会計
            CSV へ出力できます。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/export/payments.csv?scope=approved"
            download
            className="inline-flex items-center gap-1.5 rounded-md border border-kumo-line bg-kumo-base px-3 py-1.5 text-sm font-medium hover:border-kumo-brand"
          >
            <DownloadSimple size={16} />
            承認済支払 CSV
          </a>
          <a
            href="/api/export/billings.csv"
            download
            className="inline-flex items-center gap-1.5 rounded-md border border-kumo-line bg-kumo-base px-3 py-1.5 text-sm font-medium hover:border-kumo-brand"
          >
            <DownloadSimple size={16} />
            請求データ CSV
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() =>
            setFilter(filter === 'attention' ? 'all' : 'attention')
          }
          className={
            filter === 'attention'
              ? 'rounded-lg border border-kumo-brand bg-kumo-tint px-4 py-3 text-left'
              : 'rounded-lg border border-kumo-line bg-kumo-base px-4 py-3 text-left hover:border-kumo-brand'
          }
        >
          <p className="text-xs text-kumo-subtle">要対応（差戻し・確認待ち）</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {attentionCount}
            <span className="ml-1 text-sm font-normal text-kumo-subtle">
              件
            </span>
          </p>
          <p className="mt-1 text-xs text-kumo-subtle">
            クリックで要対応のみ絞り込み
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'ready' ? 'all' : 'ready')}
          className={
            filter === 'ready'
              ? 'rounded-lg border border-kumo-brand bg-kumo-tint px-4 py-3 text-left'
              : 'rounded-lg border border-kumo-line bg-kumo-base px-4 py-3 text-left hover:border-kumo-brand'
          }
        >
          <p className="text-xs text-kumo-subtle">一致・未処理（一括可）</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {readyCount}
            <span className="ml-1 text-sm font-normal text-kumo-subtle">
              件
            </span>
          </p>
          <p className="mt-1 text-xs text-kumo-subtle">
            支払 {readyPayments.length} / 請求 {readyBillings.length}
          </p>
        </button>

        <div className="rounded-lg border border-kumo-line bg-kumo-base px-4 py-3">
          <p className="text-xs text-kumo-subtle">
            支払承認済（{approvedPayments.length}件）
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {formatYen(approvedNetTotal)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-kumo-subtle">
            源泉預り {formatYen(approvedWithholdingTotal)}
          </p>
        </div>

        <div className="rounded-lg border border-kumo-line bg-kumo-base px-4 py-3">
          <p className="text-xs text-kumo-subtle">
            請求確定・発行済（{confirmedBillings.length}/{billings.length}件）
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {formatYen(confirmedBillingTotal)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-kumo-subtle">
            全体見込 {formatYen(totalBillingAll)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-kumo-line bg-kumo-base p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={
                filter === tab.key
                  ? 'rounded-md bg-kumo-brand px-3 py-1.5 text-xs font-medium text-white'
                  : 'rounded-md bg-kumo-tint px-3 py-1.5 text-xs font-medium text-kumo-default hover:bg-kumo-line'
              }
            >
              {tab.label}
              <span className="ml-1.5 tabular-nums opacity-80">
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-72">
            <Input
              aria-label="案件を検索"
              placeholder="番号・審査員・組織・QSC"
              className="w-full pr-8"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button
                type="button"
                aria-label="検索をクリア"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-kumo-subtle hover:text-kumo-default"
              >
                ×
              </button>
            ) : (
              <MagnifyingGlass
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-kumo-subtle"
              />
            )}
          </div>
          {readyPayments.length > 0 ? (
            <Button
              size="sm"
              disabled={busy !== null}
              icon={<CheckCircle size={15} />}
              onClick={() =>
                void runBatch('pay', () =>
                  action('/?bulkApprovePayments', {
                    data: { actor: '管理部門' },
                    preserveScroll: true,
                  }),
                )
              }
            >
              一致の支払を一括承認（{readyPayments.length}件）
            </Button>
          ) : null}
          {readyBillings.length > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy !== null}
              icon={<CheckCircle size={15} />}
              onClick={() =>
                void runBatch('bill', () =>
                  action('/?bulkConfirmBillings', {
                    data: { actor: '管理部門' },
                    preserveScroll: true,
                  }),
                )
              }
            >
              一致の請求を一括確定（{readyBillings.length}件）
            </Button>
          ) : null}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">
            審査員への支払（AA405）
            <span className="ml-2 text-xs font-normal text-kumo-subtle">
              {filteredPayments.length}件表示
            </span>
          </h2>
        </div>
        {filteredPayments.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-kumo-line p-4 text-sm text-kumo-subtle">
            条件に一致する支払案件はありません。
          </p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {filteredPayments.map((item) => (
              <PaymentCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>

      <div id="billings">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">
            受審組織への請求（AA402）
            <span className="ml-2 text-xs font-normal text-kumo-subtle">
              {filteredBillings.length}件表示
            </span>
          </h2>
        </div>
        {filteredBillings.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-kumo-line p-4 text-sm text-kumo-subtle">
            条件に一致する請求案件はありません。
          </p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {filteredBillings.map((item) => (
              <BillingCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>

      {recentEvents.length > 0 ? (
        <Panel title="最近のオペレーション履歴">
          <Timeline events={recentEvents} />
        </Panel>
      ) : null}
    </section>
  )
}

function PaymentCard({ item }: { item: SettledPayment }) {
  const totalRule =
    item.expectedCompensationYen +
    item.travelExpectedYen +
    item.lodgingPayableYen
  const diff = item.claimedTotalYen - totalRule

  return (
    <Link
      href={routeUrl('/payments/[paymentId]', {
        params: { paymentId: item.id },
      })}
      className={
        item.verdict === 'reject' && item.workflow === 'open'
          ? 'block rounded-lg border border-red-200 bg-kumo-base p-4 hover:border-kumo-brand dark:border-red-900/60'
          : 'block rounded-lg border border-kumo-line bg-kumo-base p-4 hover:border-kumo-brand'
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-kumo-subtle">
            {item.code} · {item.kind === 'monthly' ? '月次加算' : '審査報酬'}
          </p>
          <p className="mt-1 font-semibold">{item.title}</p>
          <p className="text-sm text-kumo-subtle">{item.subtitle}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <VerdictBadge verdict={item.verdict} />
          <PaymentWorkflowBadge status={item.workflow} />
        </div>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-6">{headline(item)}</p>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-kumo-line pt-3 text-sm">
        <p className="tabular-nums">
          振込提案{' '}
          <span className="font-semibold">{formatYen(item.netYen)}</span>
          {item.dueOn ? (
            <span className="ml-2 text-xs text-kumo-subtle">
              支払日 {formatDate(item.dueOn)}
            </span>
          ) : null}
        </p>
        <p className="text-xs">
          請求差額 <DiffValue amount={diff} />
        </p>
      </div>
      <p className="mt-1.5 text-xs font-medium text-kumo-brand">
        → {item.nextAction}
      </p>
      <Meta items={item.meta} />
    </Link>
  )
}

function BillingCard({ item }: { item: SettledBilling }) {
  const quoteDiff =
    item.quotedTotalYen === null ? 0 : item.totalYen - item.quotedTotalYen

  return (
    <Link
      href={routeUrl('/billings/[billingId]', {
        params: { billingId: item.id },
      })}
      className={
        item.verdict === 'review' && item.workflow === 'draft'
          ? 'block rounded-lg border border-amber-200 bg-kumo-base p-4 hover:border-kumo-brand dark:border-amber-900/60'
          : 'block rounded-lg border border-kumo-line bg-kumo-base p-4 hover:border-kumo-brand'
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-kumo-subtle">
            {item.code} · {item.originName}起点
          </p>
          <p className="mt-1 font-semibold">{item.title}</p>
          <p className="text-sm text-kumo-subtle">{item.subtitle}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <VerdictBadge verdict={item.verdict} />
          <BillingWorkflowBadge status={item.workflow} />
        </div>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-6">
        {billingHeadline(item)}
      </p>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-kumo-line pt-3 text-sm">
        <p className="tabular-nums">
          税込 <span className="font-semibold">{formatYen(item.totalYen)}</span>
          <span className="ml-2 text-xs text-kumo-subtle">
            {item.manDay.quoted === null
              ? `実績 ${formatDays(item.manDay.actual)}`
              : `見積 ${formatDays(item.manDay.quoted)} / 実績 ${formatDays(item.manDay.actual)}`}
          </span>
        </p>
        {item.quotedTotalYen !== null ? (
          <p className="text-xs">
            見積差額 <DiffValue amount={quoteDiff} />
          </p>
        ) : null}
      </div>
      <p className="mt-1.5 text-xs font-medium text-kumo-brand">
        → {item.nextAction}
      </p>
      <Meta items={item.meta} />
    </Link>
  )
}
