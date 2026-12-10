import { Temporal } from 'temporal-polyfill/implementation'

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const

/** 2026–2027 の国民の祝日。振替休日を含む概算 */
const HOLIDAYS = new Set([
  '2026-01-01',
  '2026-01-12',
  '2026-02-11',
  '2026-02-23',
  '2026-03-20',
  '2026-04-29',
  '2026-05-03',
  '2026-05-04',
  '2026-05-05',
  '2026-05-06',
  '2026-07-20',
  '2026-08-11',
  '2026-09-21',
  '2026-09-22',
  '2026-09-23',
  '2026-10-12',
  '2026-11-03',
  '2026-11-23',
  '2027-01-01',
  '2027-01-11',
  '2027-02-11',
  '2027-02-23',
  '2027-03-21',
  '2027-04-29',
  '2027-05-03',
  '2027-05-04',
  '2027-05-05',
  '2027-07-19',
  '2027-08-11',
  '2027-09-20',
  '2027-09-23',
  '2027-10-11',
  '2027-11-03',
  '2027-11-23',
])

function plain(iso: string): Temporal.PlainDate {
  return Temporal.PlainDate.from(iso)
}

export function addDays(iso: string, days: number): string {
  return plain(iso).add({ days }).toString()
}

export function addMonths(iso: string, months: number): string {
  return plain(iso).add({ months }).toString()
}

export function daysBetween(from: string, to: string): number {
  return plain(from).until(plain(to), { largestUnit: 'days' }).days
}

export function weekdayIndex(iso: string): number {
  const day = plain(iso).dayOfWeek
  return day === 7 ? 0 : day
}

export function isWeekend(iso: string): boolean {
  const day = weekdayIndex(iso)
  return day === 0 || day === 6
}

export function isBusinessDay(iso: string): boolean {
  return !isWeekend(iso) && !HOLIDAYS.has(iso)
}

export function nextBusinessDay(iso: string): string {
  let cursor = iso
  while (!isBusinessDay(cursor)) {
    cursor = addDays(cursor, 1)
  }
  return cursor
}

export function formatDate(iso: string): string {
  const label = WEEKDAYS[weekdayIndex(iso)] ?? ''
  return `${iso.replaceAll('-', '/')}（${label}）`
}

/**
 * 個人は承認日から1ヶ月以内。
 * 法人は承認月の翌月25日。25日が土日祝なら翌営業日。
 */
export function paymentDue(
  approvedOn: string,
  entity: 'individual' | 'corporation',
): string {
  if (entity === 'individual') return addMonths(approvedOn, 1)
  const nextMonth = plain(approvedOn).add({ months: 1 })
  const target = Temporal.PlainDate.from({
    year: nextMonth.year,
    month: nextMonth.month,
    day: 25,
  }).toString()
  return nextBusinessDay(target)
}

/** 開始30分前に到着するために必要な自宅最寄駅の出発時刻（HH:MM） */
export function earliestDeparture(
  travelMinutes: number,
  auditStart: string,
): string | null {
  const matched = /^(\d{2}):(\d{2})$/.exec(auditStart)
  const hour = Number(matched?.[1] ?? '')
  const minute = Number(matched?.[2] ?? '')
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null
  const departMinutes = hour * 60 + minute - 30 - travelMinutes
  if (departMinutes < 0) return '前日以前'
  const h = String(Math.floor(departMinutes / 60)).padStart(2, '0')
  const m = String(departMinutes % 60).padStart(2, '0')
  return `${h}:${m}`
}

/** 6:30 より前に出ないと、開始30分前に着けない */
export function departsBefore0630(
  travelMinutes: number,
  auditStart: string,
): boolean {
  const matched = /^(\d{2}):(\d{2})$/.exec(auditStart)
  const hour = Number(matched?.[1] ?? '')
  const minute = Number(matched?.[2] ?? '')
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return false
  const arriveBy = hour * 60 + minute - 30
  return arriveBy - travelMinutes < 6 * 60 + 30
}

export function formatTimestamp(iso: string): string {
  const parts = iso.split('T')
  const date = (parts[0] ?? iso).replaceAll('-', '/')
  const time = (parts[1] ?? '').slice(0, 5)
  return time ? `${date} ${time}` : date
}
