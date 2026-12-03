import type { Task } from '@/types'
import { normalizeTask } from './taskModel'

/** Local-first persistence.
 *  - key absent            → first run (caller seeds demo data, then writes immediately)
 *  - valid payload         → restored as-is, INCLUDING an empty array
 *                            (so "user deleted everything" stays empty after reload)
 *  - malformed payload     → safe empty list, never a white screen
 *  - storage blocked       → in-memory only, caller surfaces a warning
 */

export const TASKS_STORAGE_KEY = 'mindspace.tasks.v1'
const STORAGE_VERSION = 1

export type StorageStatus = 'first-run' | 'restored' | 'invalid' | 'unavailable'

export interface TaskSnapshot {
  tasks: Task[]
  status: StorageStatus
  /** Phase 3: true when at least one restored record lacked the new
   *  `projectId` field, so the caller can write the hydrated shape back once. */
  needsMigration: boolean
}

interface TaskEnvelope {
  version: number
  tasks: Task[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function extractList(parsed: unknown): unknown[] | null {
  // Envelope is the current format; a bare array is accepted for forward/backward safety.
  if (Array.isArray(parsed)) return parsed
  if (isRecord(parsed) && Array.isArray(parsed.tasks)) return parsed.tasks
  return null
}

function hydrate(list: unknown[]): { tasks: Task[]; needsMigration: boolean } {
  const seen = new Set<string>()
  const result: Task[] = []
  let needsMigration = false
  for (const item of list) {
    // Records saved in phase 2 have no projectId. normalizeTask fills it with
    // null; flag the payload so the store persists that upgraded shape once.
    if (isRecord(item) && !('projectId' in item)) needsMigration = true
    // A single poisoned record must not break the whole list.
    let task: Task | null = null
    try {
      task = normalizeTask(item)
    } catch {
      task = null
    }
    if (!task || seen.has(task.id)) continue
    seen.add(task.id)
    result.push(task)
  }
  return { tasks: result, needsMigration }
}

export function loadTaskSnapshot(): TaskSnapshot {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(TASKS_STORAGE_KEY)
  } catch {
    return { tasks: [], status: 'unavailable', needsMigration: false }
  }

  if (raw === null) return { tasks: [], status: 'first-run', needsMigration: false }

  try {
    const parsed: unknown = JSON.parse(raw)
    const list = extractList(parsed)
    if (!list) {
      console.warn('[MINDSPACE] 本地任务数据格式异常，已按空列表处理。')
      return { tasks: [], status: 'invalid', needsMigration: false }
    }
    const hydrated = hydrate(list)
    return { tasks: hydrated.tasks, status: 'restored', needsMigration: hydrated.needsMigration }
  } catch {
    console.warn('[MINDSPACE] 本地任务数据无法解析，已按空列表处理。')
    return { tasks: [], status: 'invalid', needsMigration: false }
  }
}

export function persistTasks(tasks: Task[]): boolean {
  const envelope: TaskEnvelope = { version: STORAGE_VERSION, tasks }
  try {
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}
