import type { Priority, Task, TaskCategory, TaskInput, TaskStatus } from '@/types'
import { categoryOptions, priorityOptions, statusOptions } from '@/config/tasks'
import { isValidDateISO } from './date'

/** Collision-safe enough for a local-first app, without needing a crypto polyfill. */
let sequence = 0
export function makeTaskId(): string {
  sequence += 1
  return `t-${Date.now().toString(36)}-${sequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`
}

const priorityValues = new Set<string>(priorityOptions.map((option) => option.value))
const statusValues = new Set<string>(statusOptions.map((option) => option.value))
const categoryValues = new Set<string>(categoryOptions.map((option) => option.value))

function asPriority(value: unknown): Priority {
  return typeof value === 'string' && priorityValues.has(value) ? (value as Priority) : 'medium'
}
function asStatus(value: unknown): TaskStatus {
  return typeof value === 'string' && statusValues.has(value) ? (value as TaskStatus) : 'todo'
}
function asCategory(value: unknown): TaskCategory {
  return typeof value === 'string' && categoryValues.has(value)
    ? (value as TaskCategory)
    : 'other'
}
function asText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}
function asTimestamp(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const time = new Date(value).getTime()
    if (!Number.isNaN(time)) return value
  }
  return fallback
}
function asId(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.slice(0, 120) : makeTaskId()
}

/** Phase 3: project link. Missing/!string/blank all hydrate to null so tasks
 *  persisted in phase 2 remain valid without any migration step. */
function asProjectId(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.slice(0, 120) : null
}

export function isValidTitle(title: string): boolean {
  const trimmed = title.trim()
  return trimmed.length > 0 && trimmed.length <= 60
}

/** Builds a fully-formed task from user input. Callers validate the title first. */
export function buildTask(input: TaskInput): Task {
  const now = new Date().toISOString()
  return {
    id: makeTaskId(),
    title: input.title.trim().slice(0, 60),
    description: asText(input.description, 500).trim(),
    category: asCategory(input.category),
    priority: asPriority(input.priority),
    status: asStatus(input.status),
    dueDate: isValidDateISO(input.dueDate) ? input.dueDate : null,
    projectId: asProjectId(input.projectId),
    createdAt: now,
    updatedAt: now,
  }
}

/** Merges an edit payload into an existing task, touching `updatedAt`. */
export function mergeTask(task: Task, input: TaskInput): Task {
  return {
    ...task,
    title: input.title.trim().slice(0, 60),
    description: asText(input.description, 500).trim(),
    category: asCategory(input.category),
    priority: asPriority(input.priority),
    status: asStatus(input.status),
    dueDate: isValidDateISO(input.dueDate) ? input.dueDate : null,
    // The shared task form does not submit this field. Only overwrite the link
    // when a caller explicitly passes it (e.g. editing from a project detail page).
    projectId:
      input.projectId === undefined ? (task.projectId ?? null) : asProjectId(input.projectId),
    updatedAt: new Date().toISOString(),
  }
}

/** Defensive hydration of persisted / imported records.
 *  Returns null for anything that cannot be shown safely — never throws. */
export function normalizeTask(raw: unknown): Task | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const title = asText(record.title, 200).trim()
  if (!title) return null

  const fallback = new Date().toISOString()
  const createdAt = asTimestamp(record.createdAt, fallback)
  return {
    id: asId(record.id),
    title: title.slice(0, 60),
    description: asText(record.description, 500),
    category: asCategory(record.category),
    priority: asPriority(record.priority),
    status: asStatus(record.status),
    dueDate: isValidDateISO(record.dueDate) ? (record.dueDate as string) : null,
    projectId: asProjectId(record.projectId),
    createdAt,
    updatedAt: asTimestamp(record.updatedAt, createdAt),
  }
}

const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

/** Unfinished first, then priority, then earliest deadline, then newest. */
export function compareTasks(a: Task, b: Task): number {
  const aDone = a.status === 'completed' ? 1 : 0
  const bDone = b.status === 'completed' ? 1 : 0
  if (aDone !== bDone) return aDone - bDone
  if (priorityRank[a.priority] !== priorityRank[b.priority]) {
    return priorityRank[a.priority] - priorityRank[b.priority]
  }
  const aDue = a.dueDate ?? '9999-12-31'
  const bDue = b.dueDate ?? '9999-12-31'
  if (aDue !== bDue) return aDue < bDue ? -1 : 1
  return b.createdAt.localeCompare(a.createdAt)
}
