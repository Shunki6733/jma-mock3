import { defineHandler, defineHead, type InferProps } from 'void'

import { instructionText, stageManDays } from '@/domain/documents'
import { FIXED_FEE_LABEL } from '@/domain/format'
import { loadDerived } from '@/server/store'

export const loader = defineHandler(async (c) => {
  const quoteId = c.req.param('quoteId') ?? ''
  const { catalog } = await loadDerived()
  const quote = catalog.quotes.find((item) => item.id === quoteId) ?? null
  if (!quote) c.status(404)
  const plan = quote
    ? (catalog.plans.find((item) => item.id === quote.planId) ?? null)
    : null
  const org = quote
    ? (catalog.organizations.find((item) => item.id === quote.organizationId) ??
      null)
    : null
  const settled = plan?.billingId
    ? (catalog.settledBillings.find((item) => item.id === plan.billingId) ??
      null)
    : null
  return {
    quote,
    plan: plan
      ? {
          id: plan.id,
          code: plan.code,
          actualManDays: stageManDays(plan),
          instruction: instructionText(plan),
        }
      : null,
    org: org
      ? {
          name: org.name,
          qscRef: org.qscRef,
          fixedFee: FIXED_FEE_LABEL[org.fixedFee],
          employees: org.employees,
        }
      : null,
    billing: settled
      ? {
          id: settled.id,
          code: settled.code,
          totalYen: settled.totalYen,
          lines: settled.lines,
        }
      : null,
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead<Props>((_c, props) => ({
  title: props.quote
    ? `${props.org?.name ?? '見積'}（${props.quote.code}）`
    : '見積',
}))
