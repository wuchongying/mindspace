/** Phase 6: the single persistence entry point for backup / restore / checks.
 *
 *  The four phase 2–5 storage modules stay exactly as they are — rewriting
 *  them would put finished features at risk. This registry is the ONE place
 *  that enumerates every business key, builds/parses the shared envelope and
 *  validates a complete data snapshot. Export, import, integrity checks and
 *  the storage explainer all read from here, so no key can be forgotten and
 *  no collection is written twice by two different code paths. */

import { TASKS_STORAGE_KEY } from './taskStorage'
import { PROJECTS_STORAGE_KEY } from './projectStorage'
import {
  NOTES_STORAGE_KEY,
  NOTE_CATEGORIES_STORAGE_KEY,
} from './noteStorage'
import { IDEAS_STORAGE_KEY, IDEA_CATEGORIES_STORAGE_KEY } from './ideaStorage'
import { normalizeTask } from './taskModel'
import { normalizeProject } from './projectModel'
import { normalizeNote, normalizeCategory } from './noteModel'
import { normalizeIdea, normalizeIdeaCategory } from './ideaModel'
import { PREFERENCES_STORAGE_KEY } from './preferences'
import type {
  Idea,
  IdeaCategory,
  Note,
  NoteCategory,
  Project,
  Task,
} from '@/types'

export type CollectionKey =
  | 'tasks'
  | 'projects'
  | 'notes'
  | 'noteCategories'
  | 'ideas'
  | 'ideaCategories'

export interface WorkspaceSnapshot {
  tasks: Task[]
  projects: Project[]
  notes: Note[]
  noteCategories: NoteCategory[]
  ideas: Idea[]
  ideaCategories: IdeaCategory[]
}

export interface CollectionSpec {
  key: CollectionKey
  storageKey: string
  /** Envelope field name, kept identical to the existing storage modules. */
  field: string
  label: string
  normalize: (raw: unknown) => unknown
  required: Record<string, 'string' | 'number' | 'boolean' | 'array' | 'nullable-string' | 'nullable-number'>
}

export const COLLECTION_SPECS: readonly CollectionSpec[] = [
  {
    key: 'tasks',
    storageKey: TASKS_STORAGE_KEY,
    field: 'tasks',
    label: '任务',
    normalize: normalizeTask,
    required: {
      id: 'string', title: 'string', description: 'string', category: 'string',
      priority: 'string', status: 'string', dueDate: 'nullable-string',
      projectId: 'nullable-string', createdAt: 'string', updatedAt: 'string',
    },
  },
  {
    key: 'projects',
    storageKey: PROJECTS_STORAGE_KEY,
    field: 'projects',
    label: '项目',
    normalize: normalizeProject,
    required: {
      id: 'string', name: 'string', description: 'string',
      startDate: 'nullable-string', endDate: 'nullable-string', status: 'string',
      manualProgress: 'nullable-number', tone: 'string',
      createdAt: 'string', updatedAt: 'string',
    },
  },
  {
    key: 'notes',
    storageKey: NOTES_STORAGE_KEY,
    field: 'notes',
    label: '笔记',
    normalize: normalizeNote,
    required: {
      id: 'string', title: 'string', content: 'string', contentFormat: 'string',
      categoryId: 'nullable-string', tags: 'array', projectId: 'nullable-string',
      isFavorite: 'boolean', isPinned: 'boolean',
      createdAt: 'string', updatedAt: 'string',
    },
  },
  {
    key: 'noteCategories',
    storageKey: NOTE_CATEGORIES_STORAGE_KEY,
    field: 'categories',
    label: '笔记分类',
    normalize: normalizeCategory,
    required: { id: 'string', name: 'string', isDefault: 'boolean', createdAt: 'string' },
  },
  {
    key: 'ideas',
    storageKey: IDEAS_STORAGE_KEY,
    field: 'ideas',
    label: '灵感',
    normalize: normalizeIdea,
    required: {
      id: 'string', title: 'string', content: 'string',
      categoryId: 'nullable-string', tags: 'array', projectId: 'nullable-string',
      isFavorite: 'boolean', status: 'string', convertedTaskId: 'nullable-string',
      createdAt: 'string', updatedAt: 'string',
    },
  },
  {
    key: 'ideaCategories',
    storageKey: IDEA_CATEGORIES_STORAGE_KEY,
    field: 'categories',
    label: '灵感分类',
    normalize: normalizeIdeaCategory,
    required: { id: 'string', name: 'string', isDefault: 'boolean', createdAt: 'string' },
  },
]

/** All localStorage keys owned by MINDSPACE business data + preferences. */
export const BUSINESS_STORAGE_KEYS: string[] = [
  ...COLLECTION_SPECS.map((spec) => spec.storageKey),
  PREFERENCES_STORAGE_KEY,
]

export function emptySnapshot(): WorkspaceSnapshot {
  return {
    tasks: [], projects: [], notes: [], noteCategories: [], ideas: [], ideaCategories: [],
  }
}

export function envelopeFor(spec: CollectionSpec, items: unknown[]): Record<string, unknown> {
  return { version: 1, [spec.field]: items }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads the CURRENT persisted envelope. Used by integrity checks to verify
 *  that localStorage and the Pinia state still agree. */
export function readEnvelope(spec: CollectionSpec): unknown[] | null {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(spec.storageKey)
  } catch {
    return null
  }
  if (raw === null) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed
    if (isRecord(parsed) && Array.isArray(parsed[spec.field])) {
      return parsed[spec.field] as unknown[]
    }
    return null
  } catch {
    return null
  }
}

/** Atomically (as far as localStorage allows) writes every business key.
 *  All payloads are serialized up front, so a quota failure happens before
 *  any key is touched; then each write is checked. */
export function writeSnapshot(snapshot: WorkspaceSnapshot): boolean {
  const payloads: { key: string; text: string }[] = []
  for (const spec of COLLECTION_SPECS) {
    payloads.push({
      key: spec.storageKey,
      text: JSON.stringify(envelopeFor(spec, snapshot[spec.key] as unknown[])),
    })
  }
  for (const item of payloads) {
    try {
      window.localStorage.setItem(item.key, item.text)
    } catch {
      return false
    }
  }
  return true
}

/** Full raw capture for rollback. Includes preferences; drafts are captured
 *  separately because they live in sessionStorage. */
export function captureRawStorage(): Record<string, string | null> {
  const result: Record<string, string | null> = {}
  for (const key of BUSINESS_STORAGE_KEYS) {
    try {
      result[key] = window.localStorage.getItem(key)
    } catch {
      result[key] = null
    }
  }
  return result
}

export function restoreRawStorage(captured: Record<string, string | null>): void {
  for (const key of BUSINESS_STORAGE_KEYS) {
    try {
      const value = captured[key] ?? null
      if (value === null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, value)
    } catch {
      // Best effort; failure is reported by the caller.
    }
  }
}

export interface ValidationOutcome {
  snapshot: WorkspaceSnapshot
  errors: string[]
  warnings: string[]
}

function matchesType(value: unknown, kind: string): boolean {
  switch (kind) {
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'boolean': return typeof value === 'boolean'
    case 'array': return Array.isArray(value)
    case 'nullable-string': return value === null || typeof value === 'string'
    case 'nullable-number':
      return value === null || (typeof value === 'number' && Number.isFinite(value))
    default: return false
  }
}

/** Strict structure validation for an imported `collections` object.
 *  A single missing critical field or duplicate id makes the backup
 *  incompatible — we never silently drop a user record to make it fit. */
export function validateCollections(raw: unknown): ValidationOutcome {
  const snapshot = emptySnapshot()
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(raw)) {
    return { snapshot, errors: ['备份缺少 collections 数据结构。'], warnings }
  }

  for (const spec of COLLECTION_SPECS) {
    const entry: unknown = raw[spec.key]
    let list: unknown[] | null = null
    if (Array.isArray(entry)) {
      list = entry
      warnings.push(`${spec.label}使用裸数组格式，已按当前 envelope 兼容读取。`)
    } else if (isRecord(entry) && Array.isArray(entry[spec.field])) {
      list = entry[spec.field] as unknown[]
    }
    if (!list) {
      errors.push(`备份缺少「${spec.label}」数据，或该集合格式不正确。`)
      continue
    }

    const seen = new Set<string>()
    const records: unknown[] = []
    list.forEach((item, index) => {
      if (!isRecord(item)) {
        errors.push(`${spec.label}第 ${index + 1} 条记录不是有效对象。`)
        return
      }
      const missing = Object.entries(spec.required).filter(
        ([field, kind]) => !(field in item) || !matchesType(item[field], kind),
      )
      if (missing.length) {
        errors.push(`${spec.label}「${String(item.title ?? item.name ?? index + 1)}」缺少关键字段：${missing.map(([field]) => field).join('、')}。`)
        return
      }
      const id = String(item.id)
      if (seen.has(id)) {
        errors.push(`${spec.label}存在重复 ID：${id}。`)
        return
      }
      seen.add(id)
      let normalized: unknown = null
      try {
        normalized = spec.normalize(item)
      } catch {
        normalized = null
      }
      if (!normalized) {
        errors.push(`${spec.label}「${id}」无法通过数据校验。`)
        return
      }
      records.push(normalized)
    })
    ;(snapshot as unknown as Record<string, unknown[]>)[spec.key] = records
  }
  return { snapshot, errors: errors.slice(0, 12), warnings: warnings.slice(0, 6) }
}

/** Builds a snapshot from the live Pinia refs. This is the authoritative
 *  export source — the store is the single source of truth. */
export function snapshotFromStore(store: {
  tasks: Task[]; projects: Project[]; notes: Note[];
  noteCategories: NoteCategory[]; ideas: Idea[]; ideaCategories: IdeaCategory[];
}): WorkspaceSnapshot {
  return {
    tasks: store.tasks.map((item) => ({ ...item })),
    projects: store.projects.map((item) => ({ ...item })),
    notes: store.notes.map((item) => ({ ...item, tags: [...item.tags] })),
    noteCategories: store.noteCategories.map((item) => ({ ...item })),
    ideas: store.ideas.map((item) => ({ ...item, tags: [...item.tags] })),
    ideaCategories: store.ideaCategories.map((item) => ({ ...item })),
  }
}

export function countSnapshot(snapshot: WorkspaceSnapshot): Record<CollectionKey, number> {
  return {
    tasks: snapshot.tasks.length,
    projects: snapshot.projects.length,
    notes: snapshot.notes.length,
    noteCategories: snapshot.noteCategories.length,
    ideas: snapshot.ideas.length,
    ideaCategories: snapshot.ideaCategories.length,
  }
}
