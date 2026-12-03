import type {
  Project,
  ProjectInput,
  ProjectSort,
  ProjectStatus,
  Tone,
} from '@/types'
import { projectStatusOptions, projectTones } from '@/config/projects'
import { isValidDateISO } from './date'

/** Project-side model helpers, mirroring taskModel.ts: build / merge / hydrate /
 *  compare. Keeping them pure makes the store a thin orchestration layer. */

let sequence = 0
export function makeProjectId(): string {
  sequence += 1
  return `p-${Date.now().toString(36)}-${sequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`
}

const statusValues = new Set<string>(projectStatusOptions.map((option) => option.value))
const toneValues = new Set<string>(projectTones)

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Math.round(value)))
}

/** Accepts the pre-phase-3 `active` value so any legacy payload still hydrates. */
function asStatus(value: unknown): ProjectStatus {
  if (value === 'active') return 'in_progress'
  return typeof value === 'string' && statusValues.has(value)
    ? (value as ProjectStatus)
    : 'planning'
}

function asTone(value: unknown): Tone {
  return typeof value === 'string' && toneValues.has(value) ? (value as Tone) : 'brand'
}

function asText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function asDate(value: unknown): string | null {
  return isValidDateISO(value) ? (value as string) : null
}

function asTimestamp(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const time = new Date(value).getTime()
    if (!Number.isNaN(time)) return value
  }
  return fallback
}

function asId(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.slice(0, 120) : makeProjectId()
}

function asManualProgress(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? clampProgress(value) : null
}

export function isValidProjectName(name: string): boolean {
  const trimmed = name.trim()
  return trimmed.length > 0 && trimmed.length <= 60
}

/** An end date is never allowed to precede the start date. Either may be unset. */
export function isValidDateRange(start: string | null, end: string | null): boolean {
  if (!start || !end) return true
  return end >= start
}

export function buildProject(input: ProjectInput): Project {
  const now = new Date().toISOString()
  return {
    id: makeProjectId(),
    name: input.name.trim().slice(0, 60),
    description: asText(input.description, 500).trim(),
    startDate: asDate(input.startDate),
    endDate: asDate(input.endDate),
    status: asStatus(input.status),
    manualProgress: input.manualProgress === undefined ? null : asManualProgress(input.manualProgress),
    tone: asTone(input.tone),
    createdAt: now,
    updatedAt: now,
  }
}

/** Merges an edit payload, touching `updatedAt`. The `id` and `createdAt` never change. */
export function mergeProject(project: Project, input: ProjectInput): Project {
  return {
    ...project,
    name: input.name.trim().slice(0, 60),
    description: asText(input.description, 500).trim(),
    startDate: asDate(input.startDate),
    endDate: asDate(input.endDate),
    status: asStatus(input.status),
    manualProgress: input.manualProgress === undefined ? project.manualProgress : asManualProgress(input.manualProgress),
    tone: input.tone === undefined ? project.tone : asTone(input.tone),
    updatedAt: new Date().toISOString(),
  }
}

/** Defensive hydration of persisted records. Never throws; returns null for
 *  anything that cannot be shown safely. Also understands the old static demo
 *  shape (`progress` / `status: active`) so no legacy payload breaks the page. */
export function normalizeProject(raw: unknown): Project | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const name = asText(record.name, 200).trim()
  if (!name) return null

  const fallback = new Date().toISOString()
  const createdAt = asTimestamp(record.createdAt, fallback)
  const legacyProgress = record.manualProgress === undefined ? record.progress : record.manualProgress

  return {
    id: asId(record.id),
    name: name.slice(0, 60),
    description: asText(record.description, 500).trim(),
    startDate: asDate(record.startDate),
    endDate: asDate(record.endDate),
    status: asStatus(record.status),
    manualProgress: asManualProgress(legacyProgress),
    tone: asTone(record.tone),
    createdAt,
    updatedAt: asTimestamp(record.updatedAt, createdAt),
  }
}

/** The core phase-3 rule, kept as a pure function so every surface agrees:
 *  linked tasks win; otherwise the manual value; otherwise 0. */
export function computeProgress(
  taskCount: number,
  completedTaskCount: number,
  manualProgress: number | null,
): number {
  if (taskCount > 0) return Math.round((completedTaskCount / taskCount) * 100)
  return manualProgress ?? 0
}

export function compareProjects(a: Project, b: Project, sort: ProjectSort): number {
  switch (sort) {
    case 'created-desc':
      return b.createdAt.localeCompare(a.createdAt)
    case 'created-asc':
      return a.createdAt.localeCompare(b.createdAt)
    case 'name':
      return a.name.localeCompare(b.name, 'zh-Hans-CN') || b.createdAt.localeCompare(a.createdAt)
    case 'updated-desc':
    default:
      return b.updatedAt.localeCompare(a.updatedAt)
  }
}
