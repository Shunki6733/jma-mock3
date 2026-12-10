import { defineHandler } from 'void'

import { buildPaymentsCsv } from '@/domain/workspace'
import { loadDerived } from '@/server/store'

export const GET = defineHandler(async (c) => {
  const { catalog } = await loadDerived()
  const onlyApproved = c.req.query('scope') === 'approved'
  const list = onlyApproved
    ? catalog.settledPayments.filter((item) => item.workflow === 'approved')
    : catalog.settledPayments
  const csv = buildPaymentsCsv(list)
  const filename = onlyApproved
    ? 'jma-payments-approved.csv'
    : 'jma-payments-all.csv'
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
    },
  })
})
