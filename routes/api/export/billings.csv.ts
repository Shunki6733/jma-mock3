import { defineHandler } from 'void'

import { buildBillingsCsv } from '@/domain/workspace'
import { loadDerived } from '@/server/store'

export const GET = defineHandler(async (c) => {
  const { catalog } = await loadDerived()
  const onlyConfirmed = c.req.query('scope') === 'confirmed'
  const list = onlyConfirmed
    ? catalog.settledBillings.filter((item) => item.workflow !== 'draft')
    : catalog.settledBillings
  const csv = buildBillingsCsv(list)
  const filename = onlyConfirmed
    ? 'jma-billings-confirmed.csv'
    : 'jma-billings-all.csv'
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
    },
  })
})
