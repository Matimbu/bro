// Client-side validation. The same constraints are enforced again in firestore.rules.

export type Errors<T> = Partial<Record<keyof T, string>>

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const isEmail = (v: string) => EMAIL_RE.test(v.trim())

export function required(v: unknown, label: string): string | undefined {
  if (v === undefined || v === null) return `${label} is required.`
  if (typeof v === 'string' && v.trim() === '') return `${label} is required.`
  return undefined
}

export function lengthBetween(v: string, min: number, max: number, label: string) {
  const n = v.trim().length
  if (n < min) return `${label} needs at least ${min} characters.`
  if (n > max) return `${label} must be ${max} characters or fewer.`
  return undefined
}

export function intBetween(v: number, min: number, max: number, label: string) {
  if (!Number.isInteger(v)) return `${label} must be a whole number.`
  if (v < min || v > max) return `${label} must be between ${min} and ${max}.`
  return undefined
}

export function timeRange(date: string, start: string, end: string, { allowPast = false } = {}) {
  if (!DATE_RE.test(date)) return { date: 'Pick a date.' }
  if (!TIME_RE.test(start)) return { startTime: 'Pick a start time.' }
  if (!TIME_RE.test(end)) return { endTime: 'Pick an end time.' }
  if (start >= end) return { endTime: 'End time must be after the start time.' }
  if (!allowPast && date < todayISO()) return { date: 'Date cannot be in the past.' }
  return {}
}

export function todayISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return z.toISOString().slice(0, 10)
}

export const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  aStart < bEnd && bStart < aEnd

export function hasErrors(e: Record<string, string | undefined>) {
  return Object.values(e).some(Boolean)
}

export function clean<T extends Record<string, unknown>>(e: T): T {
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as T
}
