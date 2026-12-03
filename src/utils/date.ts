import type { TaskStatus } from '@/types'

/** All task deadlines are local calendar dates (`YYYY-MM-DD`), never UTC instants.
 *  Keeping them as comparable strings avoids the classic `new Date('YYYY-MM-DD')`
 *  timezone shift that makes a task due "today" appear as yesterday. */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function toDateISO(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayISO(): string {
  return toDateISO(new Date())
}

/** Strict validation: rejects both malformed strings and impossible dates. */
export function isValidDateISO(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  )
}

export function isToday(value: string | null): boolean {
  return value !== null && value === todayISO()
}

export function isPastDate(value: string | null): boolean {
  return value !== null && value < todayISO()
}

export function isOverdue(value: string | null, status: TaskStatus): boolean {
  return status !== 'completed' && isPastDate(value)
}

/** Unified short date used across the task list, dashboard and confirmation copy. */
export function formatShortDate(value: string | null): string {
  if (!value || !isValidDateISO(value)) return '未设截止'
  const [year, month, day] = value.split('-').map(Number)
  const currentYear = new Date().getFullYear()
  const head = year === currentYear ? '' : `${year} 年 `
  return `${head}${month} 月 ${day} 日`
}

/** Unified ISO timestamp display for `createdAt` / `updatedAt`. */
export function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}

/** Compact relative time used by the dashboard's recent-notes widget, matching
 *  its original copy style: 今天 09:12 / 昨天 18:40 / 11 月 9 日. */
export function formatNoteTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  const day = toDateISO(date)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (day === todayISO()) return `今天 ${time}`
  if (day === toDateISO(yesterday)) return `昨天 ${time}`
  const head = date.getFullYear() === now.getFullYear() ? '' : `${date.getFullYear()} 年 `
  return `${head}${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

/** Human hint next to the due date: 今天 / 明天 / 已逾期 / 未设截止 / plain date. */
export function dueHint(value: string | null, status: TaskStatus): string {
  if (!value) return '不限时间'
  if (status === 'completed') return formatShortDate(value)
  const today = todayISO()
  if (value === today) return '今天'
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (value === toDateISO(tomorrow)) return '明天'
  if (value < today) return '已逾期'
  return formatShortDate(value)
}
