import * as v from 'valibot'

export const resetBodySchema = v.object({
  returnTo: v.optional(v.string()),
})

export const actorBodySchema = v.object({
  actor: v.optional(v.string(), '管理部門'),
})

export const returnPaymentBodySchema = v.object({
  actor: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, '担当者名を入力してください'),
  ),
  note: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, '差戻し理由を入力してください'),
  ),
})

export const approveShortFlightBodySchema = v.object({
  actor: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, '担当者名を入力してください'),
  ),
  reason: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, '事前了承の理由を入力してください'),
  ),
})

export const confirmBillingBodySchema = v.object({
  actor: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, '担当者名を入力してください'),
  ),
  note: v.pipe(v.string(), v.trim()),
})

export const updateBillingExpensesBodySchema = v.object({
  actor: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, '担当者名を入力してください'),
  ),
  lodgingActualYen: v.pipe(
    v.union([v.number(), v.string()]),
    v.transform((value) => Number(value)),
    v.number('数値を入力してください'),
    v.minValue(0, '0円以上で入力してください'),
  ),
  taxiActualYen: v.pipe(
    v.union([v.number(), v.string()]),
    v.transform((value) => Number(value)),
    v.number('数値を入力してください'),
    v.minValue(0, '0円以上で入力してください'),
  ),
})

export const toggleDayBodySchema = v.object({
  dayIndex: v.pipe(v.number(), v.integer(), v.minValue(0)),
  actor: v.optional(v.string(), '計画部門'),
})

export const adjustDayBodySchema = v.object({
  dayIndex: v.pipe(v.number(), v.integer(), v.minValue(0)),
  delta: v.pipe(v.number(), v.minValue(-1), v.maxValue(1)),
  actor: v.optional(v.string(), '計画部門'),
})
