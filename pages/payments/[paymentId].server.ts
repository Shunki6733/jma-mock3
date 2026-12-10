import { defineHandler, defineHead, type InferProps } from 'void'

import {
  actorBodySchema,
  approveShortFlightBodySchema,
  returnPaymentBodySchema,
} from '@/server/schema'
import { loadDerived, runWorkspaceCommand } from '@/server/store'

export const loader = defineHandler(async (c) => {
  const paymentId = c.req.param('paymentId') ?? ''
  const { workspace, catalog } = await loadDerived()
  const payment =
    catalog.settledPayments.find((item) => item.id === paymentId) ?? null
  if (!payment) c.status(404)
  const plan =
    catalog.plans.find((item) => item.paymentIds.includes(paymentId)) ?? null
  const quote = plan?.quoteId
    ? (catalog.quotes.find((item) => item.id === plan.quoteId) ?? null)
    : null
  const events = workspace.events.filter(
    (event) =>
      (event.targetType === 'payment' && event.targetId === paymentId) ||
      (plan && event.targetType === 'plan' && event.targetId === plan.id),
  )
  return {
    payment,
    plan: plan ? { id: plan.id, code: plan.code } : null,
    quote: quote ? { id: quote.id, code: quote.code } : null,
    events,
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead<Props>((_c, props) => ({
  title: props.payment
    ? `${props.payment.title}（${props.payment.code}）`
    : '支払案件',
}))

export const actions = {
  approve: defineHandler.withValidator({
    body: actorBodySchema,
  })(async (c, { body }) => {
    const paymentId = c.req.param('paymentId') ?? ''
    await runWorkspaceCommand({
      type: 'approvePayment',
      paymentId,
      actor: body.actor,
    })
  }),

  returnClaim: defineHandler.withValidator({
    body: returnPaymentBodySchema,
  })(async (c, { body }) => {
    const paymentId = c.req.param('paymentId') ?? ''
    await runWorkspaceCommand({
      type: 'returnPayment',
      paymentId,
      note: body.note,
      actor: body.actor,
    })
  }),

  confirmReport: defineHandler.withValidator({
    body: actorBodySchema,
  })(async (c, { body }) => {
    const paymentId = c.req.param('paymentId') ?? ''
    await runWorkspaceCommand({
      type: 'confirmReport',
      paymentId,
      actor: body.actor,
    })
  }),

  approveShortFlight: defineHandler.withValidator({
    body: approveShortFlightBodySchema,
  })(async (c, { body }) => {
    const paymentId = c.req.param('paymentId') ?? ''
    await runWorkspaceCommand({
      type: 'approveShortFlight',
      paymentId,
      reason: body.reason,
      actor: body.actor,
    })
  }),

  acceptCorrected: defineHandler.withValidator({
    body: actorBodySchema,
  })(async (c, { body }) => {
    const paymentId = c.req.param('paymentId') ?? ''
    await runWorkspaceCommand({
      type: 'acceptCorrectedClaim',
      paymentId,
      actor: body.actor,
    })
  }),
}
