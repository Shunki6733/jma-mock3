import { defineHandler, defineHead, type InferProps } from 'void'

import { stageManDays } from '@/domain/documents'
import { loadDerived } from '@/server/store'

export const loader = defineHandler(async () => {
  const { catalog } = await loadDerived()
  return {
    quotes: catalog.quotes.map((quote) => {
      const org = catalog.organizations.find(
        (item) => item.id === quote.organizationId,
      )
      const plan = catalog.plans.find((item) => item.id === quote.planId)
      const billing = plan?.billingId
        ? catalog.settledBillings.find((item) => item.id === plan.billingId)
        : undefined
      return {
        id: quote.id,
        code: quote.code,
        orgName: org?.name ?? quote.organizationId,
        qscRef: org?.qscRef ?? '',
        planCode: plan?.code ?? '',
        manDays: quote.manDays,
        actualManDays: plan ? stageManDays(plan) : null,
        totalYen: quote.totalYen,
        actualTotalYen: billing?.totalYen ?? null,
        fixedFee: org?.fixedFee ?? 'C',
      }
    }),
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead(() => ({
  title: '見積',
}))
