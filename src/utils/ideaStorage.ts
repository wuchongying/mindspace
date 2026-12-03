import type { Idea, IdeaCategory } from '@/types'
import { normalizeIdea, normalizeIdeaCategory } from './ideaModel'

/** Phase 5 idea persistence, deliberately mirroring noteStorage.ts — two
 *  independent versioned keys:
 *  - key absent        → first run (caller seeds demo ideas / preset categories)
 *  - valid payload     → restored as-is, INCLUDING an empty array
 *                        (so "user deleted every idea" stays empty after reload)
 *  - malformed payload → safe empty list, never a white screen
 *  - storage blocked   → in-memory only, caller surfaces a warning
 *
 *  Categories have their own key so a reset ideas key cannot silently
 *  re-create categories the user deleted. */

export const IDEAS_STORAGE_KEY = 'mindspace.ideas.v1'
export const IDEA_CATEGORIES_STORAGE_KEY = 'mindspace.ideaCategories.v1'
const STORAGE_VERSION = 1

export type IdeaStorageStatus = 'first-run' | 'restored' | 'invalid' | 'unavailable'

export interface IdeaSnapshot {
  ideas: Idea[]
  status: IdeaStorageStatus
  /** True when a record used the phase-1 quick-capture shape, missed a
   *  phase-5 field, was duplicated or had to be dropped. The caller writes
   *  the hydrated shape back once; no idea content is ever rewritten. */
  needsMigration: boolean
}

export interface IdeaCategorySnapshot {
  categories: IdeaCategory[]
  status: IdeaStorageStatus
}

interface IdeaEnvelope {
  version: number
  ideas: Idea[]
}
interface CategoryEnvelope {
  version: number
  categories: IdeaCategory[]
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

/** Any legacy / wrong-typed field means the payload should be healed once. */
function recordNeedsMigration(item: unknown): boolean {
  if (!isRecord(item)) return true
  if (!('title' in item) || !('content' in item) || !Array.isArray(item.tags)) return true
  if (typeof item.isFavorite !== 'boolean') return true
  if (item.status !== 'open' && item.status !== 'converted') return true
  if (item.convertedTaskId !== null && typeof item.convertedTaskId !== 'string') return true
  if (item.categoryId !== null && typeof item.categoryId !== 'string') return true
  if (item.projectId !== null && typeof item.projectId !== 'string') return true
  if (!('createdAt' in item) || !('updatedAt' in item)) return true
  return false
}

function hydrateIdeas(list: unknown[]): { ideas: Idea[]; needsMigration: boolean } {
  const seen = new Set<string>()
  const result: Idea[] = []
  let needsMigration = false
  for (const item of list) {
    if (recordNeedsMigration(item)) needsMigration = true
    let idea: Idea | null = null
    try {
      idea = normalizeIdea(item)
    } catch {
      idea = null
    }
    // A dropped poisoned record or a duplicate id also means the payload was
    // not clean — persist the repaired list once.
    if (!idea || seen.has(idea.id)) {
      needsMigration = true
      continue
    }
    seen.add(idea.id)
    result.push(idea)
  }
  return { ideas: result, needsMigration }
}

function hydrateCategories(list: unknown[]): IdeaCategory[] {
  const seen = new Set<string>()
  const result: IdeaCategory[] = []
  for (const item of list) {
    let category: IdeaCategory | null = null
    try {
      category = normalizeIdeaCategory(item)
    } catch {
      category = null
    }
    if (!category || seen.has(category.id)) continue
    seen.add(category.id)
    result.push(category)
  }
  return result
}

export function loadIdeaSnapshot(): IdeaSnapshot {
  const { raw, blocked } = readRaw(IDEAS_STORAGE_KEY)
  if (blocked) return { ideas: [], status: 'unavailable', needsMigration: false }
  if (raw === null) return { ideas: [], status: 'first-run', needsMigration: false }

  try {
    const parsed: unknown = JSON.parse(raw)
    const list = extractList(parsed, 'ideas')
    if (!list) {
      console.warn('[MINDSPACE] 本地灵感数据格式异常，已按空列表处理。')
      return { ideas: [], status: 'invalid', needsMigration: false }
    }
    const hydrated = hydrateIdeas(list)
    return {
      ideas: hydrated.ideas,
      status: 'restored',
      needsMigration: hydrated.needsMigration,
    }
  } catch {
    console.warn('[MINDSPACE] 本地灵感数据无法解析，已按空列表处理。')
    return { ideas: [], status: 'invalid', needsMigration: false }
  }
}

export function persistIdeas(ideas: Idea[]): boolean {
  const envelope: IdeaEnvelope = { version: STORAGE_VERSION, ideas }
  try {
    window.localStorage.setItem(IDEAS_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}

export function loadIdeaCategorySnapshot(): IdeaCategorySnapshot {
  const { raw, blocked } = readRaw(IDEA_CATEGORIES_STORAGE_KEY)
  if (blocked) return { categories: [], status: 'unavailable' }
  if (raw === null) return { categories: [], status: 'first-run' }

  try {
    const parsed: unknown = JSON.parse(raw)
    const list = extractList(parsed, 'categories')
    if (!list) {
      console.warn('[MINDSPACE] 本地灵感分类数据格式异常，已按默认分类处理。')
      return { categories: [], status: 'invalid' }
    }
    return { categories: hydrateCategories(list), status: 'restored' }
  } catch {
    console.warn('[MINDSPACE] 本地灵感分类数据无法解析，已按默认分类处理。')
    return { categories: [], status: 'invalid' }
  }
}

export function persistIdeaCategories(categories: IdeaCategory[]): boolean {
  const envelope: CategoryEnvelope = { version: STORAGE_VERSION, categories }
  try {
    window.localStorage.setItem(IDEA_CATEGORIES_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}
