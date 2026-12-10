import { defineHandler, defineHead, type InferProps } from 'void'

import { stageManDays, teamHeadcount } from '@/domain/documents'
import { loadDerived } from '@/server/store'

export const loader = defineHandler(async () => {
  const { catalog } = await loadDerived()
  return {
    plans: catalog.plans.map((plan) => {
      const org = catalog.organizations.find(
        (item) => item.id === plan.organizationId,
      )
      return {
        id: plan.id,
        code: plan.code,
        orgName: org?.name ?? plan.organizationId,
        qscRef: org?.qscRef ?? '',
        standards: plan.standards,
        auditStart: plan.auditStart,
        manDays: stageManDays(plan),
        quotedManDays: plan.quotedManDays,
        team: teamHeadcount(plan),
        onsite: plan.onsite,
        cancelledCount: plan.days.filter((day) => day.cancelled).length,
      }
    }),
  }
})

export type Props = InferProps<typeof loader>

export const head = defineHead(() => ({
  title: '審査計画',
}))
