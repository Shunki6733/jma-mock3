import { defineHandler, defineHead, type InferProps } from 'void'

import {
  actorBodySchema,
  confirmBillingBodySchema,
  updateBillingExpensesBodySchema,
} from '@/server/schema'
import { loadDerived, runWorkspaceCommand } from '@/server/store'

export const loader = defineHandler(async (c) => {
  const billingId = c.req.param('billingId') ?? ''
  const { workspace, catalog } = await loadDerived()
  const billing =
    catalog.settledBillings.find((item) => item.id === billingId) ?? null
  if (!billing) c.status(404)
  const plan =
    catalog.plans.find((item) => item.billingId === billingId) ?? null
  const quote = plan?.quoteId
    ? (catalog.quotes.find((item) => item.id === plan.quoteId) ?? null)
    : null
  const events = workspace.events.filter(
    (event) =>
      (event.targetType === 'billing' && event.targetId === billingId) ||
      (plan && event.targetType === 'plan' && event.targetId === plan.id),
  )
  return {
    billing,
    plan: plan
      ? {
          id: plan.id,
          code: plan.code,
          lodgingActualYen: plan.lodgingActualYen,
          taxiActualYen: plan.taxiActualYen,
        }
      : null,
    quote: quote ? { id: quote.id, code: quote.code } : null,
    events,
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead<Props>((_c, props) => ({
  title: props.billing
    ? `${props.billing.title}（${props.billing.code}）`
    : '請求案件',
}))

export const actions = {
  confirm: defineHandler.withValidator({
    body: confirmBillingBodySchema,
  })(async (c, { body }) => {
    const billingId = c.req.param('billingId') ?? ''
    await runWorkspaceCommand({
      type: 'confirmBilling',
      billingId,
      note: body.note,
      actor: body.actor,
    })
  }),

  issue: defineHandler.withValidator({
    body: actorBodySchema,
  })(async (c, { body }) => {
    const billingId = c.req.param('billingId') ?? ''
    await runWorkspaceCommand({
      type: 'issueInvoice',
      billingId,
      actor: body.actor,
    })
  }),

  updateExpenses: defineHandler.withValidator({
    body: updateBillingExpensesBodySchema,
  })(async (c, { body }) => {
    const billingId = c.req.param('billingId') ?? ''
    await runWorkspaceCommand({
      type: 'updateBillingExpenses',
      billingId,
      lodgingActualYen: body.lodgingActualYen,
      taxiActualYen: body.taxiActualYen,
      actor: body.actor,
    })
  }),
}
