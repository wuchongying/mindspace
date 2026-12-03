import type { Note, NoteCategory } from '@/types'
import { normalizeCategory, normalizeNote } from './noteModel'

/** Phase 4 note persistence, deliberately mirroring taskStorage.ts and
 *  projectStorage.ts — two independent versioned keys:
 *  - key absent        → first run (caller seeds demo notes / default categories)
 *  - valid payload     → restored as-is, INCLUDING an empty array
 *                        (so "user deleted every note" stays empty after reload)
 *  - malformed payload → safe empty list, never a white screen
 *  - storage blocked   → in-memory only, caller surfaces a warning
 *
 *  Categories have their own key: deleting a custom category must never be
 *  silently re-created just because the notes key happened to be reset. */

export const NOTES_STORAGE_KEY = 'mindspace.notes.v1'
export const NOTE_CATEGORIES_STORAGE_KEY = 'mindspace.noteCategories.v1'
const STORAGE_VERSION = 1

export type NoteStorageStatus = 'first-run' | 'restored' | 'invalid' | 'unavailable'

export interface NoteSnapshot {
  notes: Note[]
  status: NoteStorageStatus
  /** True when a restored record was skipped, de-duplicated or lacked a
   *  phase-4 field. The caller writes the hydrated shape back once so storage
   *  heals itself; no note content is changed. */
  needsMigration: boolean
}

export interface NoteCategorySnapshot {
  categories: NoteCategory[]
  status: NoteStorageStatus
}

interface NoteEnvelope {
  version: number
  notes: Note[]
}
interface CategoryEnvelope {
  version: number
  categories: NoteCategory[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readRaw(key: string): { raw: string | null; blocked: boolean } {
  try {
    return { raw: window.localStorage.getItem(key), blocked: false }
  } catch {
    return { raw: null, blocked: true }
  }
}

function extractList(parsed: unknown, field: string): unknown[] | null {
  // Envelope is the current format; a bare array is accepted for safety.
  if (Array.isArray(parsed)) return parsed
  if (isRecord(parsed) && Array.isArray(parsed[field])) return parsed[field] as unknown[]
  return null
}

/** A record needs migration if it uses the phase-1 static shape (`excerpt`),
 *  misses any phase-4 field, or carries a wrong-typed field. */
function recordNeedsMigration(item: unknown): boolean {
  if (!isRecord(item)) return true
  if (!('content' in item) || !Array.isArray(item.tags)) return true
  if (typeof item.isFavorite !== 'boolean' || typeof item.isPinned !== 'boolean') return true
  if (item.categoryId !== null && typeof item.categoryId !== 'string') return true
  if (item.projectId !== null && typeof item.projectId !== 'string') return true
  if (!('createdAt' in item) || !('updatedAt' in item)) return true
  // Phase 5: writing the inferred content format back once makes the version
  // marker explicit. Content itself is never rewritten by this migration.
  if (item.contentFormat !== 'plain' && item.contentFormat !== 'rich') return true
  return false
}

function hydrateNotes(list: unknown[]): { notes: Note[]; needsMigration: boolean } {
  const seen = new Set<string>()
  const result: Note[] = []
  let needsMigration = false
  for (const item of list) {
    if (recordNeedsMigration(item)) needsMigration = true
    let note: Note | null = null
    try {
      note = normalizeNote(item)
    } catch {
      note = null
    }
    // A dropped poisoned record or a duplicate id also means the payload was
    // not clean — persist the repaired list once.
    if (!note || seen.has(note.id)) {
      needsMigration = true
      continue
    }
    seen.add(note.id)
    result.push(note)
  }
  return { notes: result, needsMigration }
}

function hydrateCategories(list: unknown[]): NoteCategory[] {
  const seen = new Set<string>()
  const result: NoteCategory[] = []
  for (const item of list) {
    let category: NoteCategory | null = null
    try {
      category = normalizeCategory(item)
    } catch {
      category = null
    }
    if (!category || seen.has(category.id)) continue
    seen.add(category.id)
    result.push(category)
  }
  return result
}

export function loadNoteSnapshot(): NoteSnapshot {
  const { raw, blocked } = readRaw(NOTES_STORAGE_KEY)
  if (blocked) return { notes: [], status: 'unavailable', needsMigration: false }
  if (raw === null) return { notes: [], status: 'first-run', needsMigration: false }

  try {
    const parsed: unknown = JSON.parse(raw)
    const list = extractList(parsed, 'notes')
    if (!list) {
      console.warn('[MINDSPACE] 本地笔记数据格式异常，已按空列表处理。')
      return { notes: [], status: 'invalid', needsMigration: false }
    }
    const hydrated = hydrateNotes(list)
    return {
      notes: hydrated.notes,
      status: 'restored',
      needsMigration: hydrated.needsMigration,
    }
  } catch {
    console.warn('[MINDSPACE] 本地笔记数据无法解析，已按空列表处理。')
    return { notes: [], status: 'invalid', needsMigration: false }
  }
}

export function persistNotes(notes: Note[]): boolean {
  const envelope: NoteEnvelope = { version: STORAGE_VERSION, notes }
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}

export function loadCategorySnapshot(): NoteCategorySnapshot {
  const { raw, blocked } = readRaw(NOTE_CATEGORIES_STORAGE_KEY)
  if (blocked) return { categories: [], status: 'unavailable' }
  if (raw === null) return { categories: [], status: 'first-run' }

  try {
    const parsed: unknown = JSON.parse(raw)
    const list = extractList(parsed, 'categories')
    if (!list) {
      console.warn('[MINDSPACE] 本地笔记分类数据格式异常，已按默认分类处理。')
      return { categories: [], status: 'invalid' }
    }
    return { categories: hydrateCategories(list), status: 'restored' }
  } catch {
    console.warn('[MINDSPACE] 本地笔记分类数据无法解析，已按默认分类处理。')
    return { categories: [], status: 'invalid' }
  }
}

export function persistCategories(categories: NoteCategory[]): boolean {
  const envelope: CategoryEnvelope = { version: STORAGE_VERSION, categories }
  try {
    window.localStorage.setItem(NOTE_CATEGORIES_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}
