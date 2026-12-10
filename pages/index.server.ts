import { defineHandler, defineHead, type InferProps } from 'void'
import type { Href } from 'void/routes'

import { actorBodySchema, resetBodySchema } from '@/server/schema'
import { loadDerived, runWorkspaceCommand } from '@/server/store'

function isInternalHref(value: string): value is Href {
  return value.startsWith('/') && !value.startsWith('//')
}

export const loader = defineHandler(async () => {
  const { workspace, catalog } = await loadDerived()
  return {
    payments: catalog.settledPayments,
    billings: catalog.settledBillings,
    recentEvents: workspace.events.slice(-6),
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead(() => ({
  title: '照合ボード',
}))

export const actions = {
  reset: defineHandler.withValidator({
    body: resetBodySchema,
  })(async (c, { body }) => {
    await runWorkspaceCommand({ type: 'reset' })
    const target = body.returnTo
    if (target && target !== '/' && isInternalHref(target)) {
      return c.redirect(target)
    }
    return undefined
  }),

  bulkApprovePayments: defineHandler.withValidator({
    body: actorBodySchema,
  })(async (_c, { body }) => {
    await runWorkspaceCommand({
      type: 'bulkApprovePayments',
      actor: body.actor,
    })
  }),

  bulkConfirmBillings: defineHandler.withValidator({
    body: actorBodySchema,
  })(async (_c, { body }) => {
    await runWorkspaceCommand({
      type: 'bulkConfirmBillings',
      actor: body.actor,
    })
  }),
}
