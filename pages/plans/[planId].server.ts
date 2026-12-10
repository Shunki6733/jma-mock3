import { defineHandler, defineHead, type InferProps } from 'void'

import {
  instructionText,
  planRoutes,
  stageManDays,
  teamHeadcount,
} from '@/domain/documents'
import { FIXED_FEE_LABEL, ROLE_LABEL } from '@/domain/format'
import { adjustDayBodySchema, toggleDayBodySchema } from '@/server/schema'
import { loadDerived, runWorkspaceCommand } from '@/server/store'

export const loader = defineHandler(async (c) => {
  const planId = c.req.param('planId') ?? ''
  const { workspace, catalog } = await loadDerived()
  const plan = catalog.plans.find((item) => item.id === planId) ?? null
  if (!plan) c.status(404)
  const org = plan
    ? (catalog.organizations.find((item) => item.id === plan.organizationId) ??
      null)
    : null
  const quote = plan?.quoteId
    ? (catalog.quotes.find((item) => item.id === plan.quoteId) ?? null)
    : null
  const billing = plan?.billingId
    ? (catalog.settledBillings.find((item) => item.id === plan.billingId) ??
      null)
    : null
  const events = workspace.events.filter(
    (event) => event.targetType === 'plan' && event.targetId === planId,
  )
  return {
    plan: plan
      ? {
          id: plan.id,
          code: plan.code,
          standards: plan.standards,
          auditStart: plan.auditStart,
          decisionDate: plan.decisionDate,
          manDays: stageManDays(plan),
          quotedManDays: plan.quotedManDays,
          team: teamHeadcount(plan),
          onsite: plan.onsite,
          instruction: instructionText(plan),
          rows: plan.days.map((row, index) => ({
            index,
            date: row.date,
            auditorName:
              catalog.auditors.find((auditor) => auditor.id === row.auditorId)
                ?.name ?? row.auditorId,
            role: ROLE_LABEL[row.role],
            manDays: row.manDays,
            start: row.start,
            cancelled: row.cancelled,
            offEffort: row.offEffort,
          })),
          payments: catalog.settledPayments
            .filter((item) => plan.paymentIds.includes(item.id))
            .map((item) => ({
              id: item.id,
              code: item.code,
              title: item.title,
              verdict: item.verdict,
              expectedCompensationYen: item.expectedCompensationYen,
              netYen: item.netYen,
            })),
        }
      : null,
    org: org
      ? {
          name: org.name,
          qscRef: org.qscRef,
          fixedFee: FIXED_FEE_LABEL[org.fixedFee],
          stationId: org.stationId,
        }
      : null,
    quote: quote
      ? { id: quote.id, code: quote.code, totalYen: quote.totalYen }
      : null,
    billing: billing
      ? {
          id: billing.id,
          code: billing.code,
          verdict: billing.verdict,
          totalYen: billing.totalYen,
        }
      : null,
    routes:
      plan && org
        ? planRoutes(plan, org, catalog.auditors).map((route) => ({
            auditorName: route.auditorName,
            from: route.from,
            to: route.to,
            minutes: route.minutes,
            km: route.km,
            roundTripFare: route.roundTripFare,
            discount: route.discount,
          }))
        : [],
    events,
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead<Props>((_c, props) => ({
  title: props.plan
    ? `${props.org?.name ?? '審査計画'}（${props.plan.code}）`
    : '審査計画',
}))

export const actions = {
  toggleCancelled: defineHandler.withValidator({
    body: toggleDayBodySchema,
  })(async (c, { body }) => {
    const planId = c.req.param('planId') ?? ''
    await runWorkspaceCommand({
      type: 'toggleDayCancelled',
      planId,
      dayIndex: body.dayIndex,
      actor: body.actor,
    })
  }),

  adjustManDays: defineHandler.withValidator({
    body: adjustDayBodySchema,
  })(async (c, { body }) => {
    const planId = c.req.param('planId') ?? ''
    await runWorkspaceCommand({
      type: 'adjustDayManDays',
      planId,
      dayIndex: body.dayIndex,
      delta: body.delta,
      actor: body.actor,
    })
  }),
}
