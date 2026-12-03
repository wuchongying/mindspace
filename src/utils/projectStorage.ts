import type { Project } from '@/types'
import { normalizeProject } from './projectModel'

/** Phase 3 project persistence, deliberately mirroring taskStorage.ts.
 *  - key absent        → first run (caller seeds demo projects, then writes immediately)
 *  - valid payload     → restored as-is, INCLUDING an empty array
 *                        (so "user deleted every project" stays empty after reload)
 *  - malformed payload → safe empty list, never a white screen
 *  - storage blocked   → in-memory only, caller surfaces a warning
 */

export const PROJECTS_STORAGE_KEY = 'mindspace.projects.v1'
const STORAGE_VERSION = 1

export type ProjectStorageStatus = 'first-run' | 'restored' | 'invalid' | 'unavailable'

export interface ProjectSnapshot {
  projects: Project[]
  status: ProjectStorageStatus
}

interface ProjectEnvelope {
  version: number
  projects: Project[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function extractList(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed
  if (isRecord(parsed) && Array.isArray(parsed.projects)) return parsed.projects
  return null
}

function hydrate(list: unknown[]): Project[] {
  const seen = new Set<string>()
  const result: Project[] = []
  for (const item of list) {
    let project: Project | null = null
    try {
      project = normalizeProject(item)
    } catch {
      project = null
    }
    if (!project || seen.has(project.id)) continue
    seen.add(project.id)
    result.push(project)
  }
  return result
}

export function loadProjectSnapshot(): ProjectSnapshot {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY)
  } catch {
    return { projects: [], status: 'unavailable' }
  }

  if (raw === null) return { projects: [], status: 'first-run' }

  try {
    const parsed: unknown = JSON.parse(raw)
    const list = extractList(parsed)
    if (!list) {
      console.warn('[MINDSPACE] 本地项目数据格式异常，已按空列表处理。')
      return { projects: [], status: 'invalid' }
    }
    return { projects: hydrate(list), status: 'restored' }
  } catch {
    console.warn('[MINDSPACE] 本地项目数据无法解析，已按空列表处理。')
    return { projects: [], status: 'invalid' }
  }
}

export function persistProjects(projects: Project[]): boolean {
  const envelope: ProjectEnvelope = { version: STORAGE_VERSION, projects }
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}
