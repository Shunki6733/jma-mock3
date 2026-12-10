import { Badge, Button, LayerCard, Text } from '@cloudflare/kumo'
import { Check, Copy } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'

import { formatTimestamp } from '@/domain/dates'
import {
  BILLING_WORKFLOW_LABEL,
  EVENT_KIND_LABEL,
  formatSignedYen,
  PAYMENT_WORKFLOW_LABEL,
  SEVERITY_LABEL,
  VERDICT_LABEL,
} from '@/domain/format'
import type {
  BillingWorkflowStatus,
  Finding,
  OperationEvent,
  PaymentWorkflowStatus,
  Severity,
  Verdict,
} from '@/domain/types'

const VERDICT_VARIANT = {
  match: 'success',
  review: 'warning',
  reject: 'error',
  hold: 'info',
} as const

const SEVERITY_VARIANT = {
  info: 'info',
  warn: 'warning',
  block: 'error',
} as const

const PAYMENT_WORKFLOW_VARIANT = {
  open: 'secondary',
  approved: 'success',
  returned: 'warning',
} as const

const BILLING_WORKFLOW_VARIANT = {
  draft: 'secondary',
  confirmed: 'info',
  invoiced: 'success',
} as const

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return (
    <Badge variant={VERDICT_VARIANT[verdict]}>{VERDICT_LABEL[verdict]}</Badge>
  )
}

export function PaymentWorkflowBadge({
  status,
}: {
  status: PaymentWorkflowStatus
}) {
  return (
    <Badge variant={PAYMENT_WORKFLOW_VARIANT[status]}>
      {PAYMENT_WORKFLOW_LABEL[status]}
    </Badge>
  )
}

export function BillingWorkflowBadge({
  status,
}: {
  status: BillingWorkflowStatus
}) {
  return (
    <Badge variant={BILLING_WORKFLOW_VARIANT[status]}>
      {BILLING_WORKFLOW_LABEL[status]}
    </Badge>
  )
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <Badge variant={SEVERITY_VARIANT[severity]}>
      {SEVERITY_LABEL[severity]}
    </Badge>
  )
}

export function Panel({
  title,
  action,
  children,
}: {
  title?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <LayerCard className="overflow-hidden p-0">
      {title ? (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-kumo-line px-4 py-3">
          <Text as="h2" variant="heading">
            {title}
          </Text>
          {action}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </LayerCard>
  )
}

export function Findings({ findings }: { findings: Finding[] }) {
  if (findings.length === 0) {
    return (
      <p className="text-sm text-kumo-subtle">規程上の指摘事項はありません。</p>
    )
  }
  return (
    <ul className="space-y-3">
      {findings.map((item) => (
        <li
          key={`${item.code}-${item.message}`}
          className={
            item.severity === 'block'
              ? 'flex items-start gap-3 rounded-md border border-red-200/80 bg-red-50/50 p-3 dark:border-red-900/50 dark:bg-red-950/20'
              : item.severity === 'warn'
                ? 'flex items-start gap-3 rounded-md border border-amber-200/80 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/20'
                : 'flex items-start gap-3 rounded-md border border-kumo-line bg-kumo-elevated/40 p-3'
          }
        >
          <div className="pt-0.5">
            <SeverityBadge severity={item.severity} />
          </div>
          <div className="min-w-0">
            <p className="text-sm leading-6">{item.message}</p>
            <p className="mt-0.5 text-xs text-kumo-subtle">{item.clause}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Meta({ items }: { items: string[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className="rounded bg-kumo-tint px-2 py-0.5 text-xs text-kumo-brand"
        >
          {item}
        </span>
      ))}
    </div>
  )
}

export function DiffValue({ amount }: { amount: number }) {
  if (amount === 0) {
    return <span className="tabular-nums text-kumo-subtle">一致</span>
  }
  return (
    <span
      className={
        amount > 0
          ? 'font-medium tabular-nums text-red-600 dark:text-red-400'
          : 'font-medium tabular-nums text-amber-700 dark:text-amber-400'
      }
    >
      {formatSignedYen(amount)}
    </span>
  )
}

export function CopyButton({
  text,
  label = 'コピー',
}: {
  text: string
  label?: string
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={copied ? <Check size={14} /> : <Copy size={14} />}
      onClick={() => void handleCopy()}
    >
      {copied ? 'コピー済' : label}
    </Button>
  )
}

export function Timeline({ events }: { events: readonly OperationEvent[] }) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-kumo-subtle">まだ操作履歴はありません。</p>
    )
  }
  const ordered = events.toReversed()
  return (
    <ol className="space-y-3">
      {ordered.map((event) => (
        <li key={event.id} className="border-l-2 border-kumo-line pl-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-kumo-subtle">
            <span className="font-medium text-kumo-default">
              {EVENT_KIND_LABEL[event.kind]}
            </span>
            <span>·</span>
            <span>{event.actor}</span>
            <span>·</span>
            <span className="tabular-nums">{formatTimestamp(event.at)}</span>
          </div>
          <p className="mt-1 text-sm leading-6">{event.message}</p>
        </li>
      ))}
    </ol>
  )
}
