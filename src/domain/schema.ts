import * as v from 'valibot'

import {
  STANDARDS,
  type AuditPlan,
  type BillingCase,
  type PaymentCase,
  type QuoteDocument,
} from '@/domain/types'

const isoDate = v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/))

const paymentSchema = v.object({
  kind: v.picklist(['audit', 'monthly']),
  id: v.pipe(v.string(), v.minLength(1)),
  code: v.pipe(v.string(), v.minLength(1)),
  receivedOn: isoDate,
})

const billingSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  code: v.pipe(v.string(), v.minLength(1)),
  mode: v.picklist(['quote', 'fixed']),
  manDays: v.pipe(v.number(), v.minValue(0)),
  prefecture: v.pipe(v.string(), v.minLength(1)),
  standards: v.pipe(v.array(v.picklist(STANDARDS)), v.minLength(1)),
  decisionDate: isoDate,
  auditStart: isoDate,
})

const planSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  code: v.pipe(v.string(), v.minLength(1)),
  organizationId: v.pipe(v.string(), v.minLength(1)),
  auditStart: isoDate,
  days: v.pipe(v.array(v.object({ date: isoDate })), v.minLength(1)),
})

const quoteSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  code: v.pipe(v.string(), v.minLength(1)),
  planId: v.pipe(v.string(), v.minLength(1)),
  issuedOn: isoDate,
  manDays: v.pipe(v.number(), v.minValue(0)),
  lines: v.pipe(v.array(v.object({ code: v.string() })), v.minLength(1)),
})

export function assertCatalog(
  payments: readonly PaymentCase[],
  billings: readonly BillingCase[],
  plans: readonly AuditPlan[],
  quotes: readonly QuoteDocument[],
): void {
  v.parse(v.array(paymentSchema), payments)
  v.parse(v.array(billingSchema), billings)
  v.parse(v.array(planSchema), plans)
  v.parse(v.array(quoteSchema), quotes)
}
