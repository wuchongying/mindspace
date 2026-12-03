import type {
  Idea,
  IdeaCategory,
  IdeaInput,
  IdeaSort,
  IdeaStatus,
} from '@/types'
import {
  IDEA_CATEGORY_NAME_MAX,
  IDEA_CONTENT_MAX,
  IDEA_EXCERPT_MAX,
  IDEA_TITLE_MAX,
  QUICK_IDEA_TITLE_MAX,
} from '@/config/ideas'
import { normalizeTags } from './noteModel'

/** Idea-side model helpers, deliberately mirroring taskModel / projectModel /
 *  noteModel: build / merge / hydrate / compare. Pure functions keep the store
 *  a thin orchestration layer. Tag normalization is reused verbatim from the
 *  notes module so both modules share one tag convention. */

let ideaSequence = 0
export function makeIdeaId(): string {
  ideaSequence += 1
  return `idea-${Date.now().toString(36)}-${ideaSequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`
}

let categorySequence = 0
export function makeIdeaCategoryId(): string {
  categorySequence += 1
  return `ic-${Date.now().toString(36)}-${categorySequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`
}

function asText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function asOptionalId(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.slice(0, 120) : null
}

function asBool(value: unknown): boolean {
  return value === true
}

function asTimestamp(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const time = new Date(value).getTime()
    if (!Number.isNaN(time)) return value
  }
  return fallback
}

function asId(value: unknown, fallback: () => string): string {
  return typeof value === 'string' && value.trim() ? value.slice(0, 120) : fallback()
}

export function isValidIdeaTitle(title: string): boolean {
  const trimmed = title.trim()
  return trimmed.length > 0 && trimmed.length <= IDEA_TITLE_MAX
}

export function isValidIdeaContent(content: string): boolean {
  const trimmed = content.trim()
  return trimmed.length > 0 && trimmed.length <= IDEA_CONTENT_MAX
}

/** One-line preview. Ideas are plain text, so only whitespace is collapsed. */
export function makeIdeaExcerpt(content: string): string {
  const plain = content.replace(/\s+/g, ' ').trim()
  if (!plain) return '暂无内容'
  return plain.length > IDEA_EXCERPT_MAX ? `${plain.slice(0, IDEA_EXCERPT_MAX)}…` : plain
}

/** The dashboard quick capture has no title field. Derive a short readable
 *  one from the first line, keeping the full sentence in `content`. */
export function deriveQuickIdeaTitle(content: string): string {
  const firstLine = content.trim().split('\n').find((line) => line.trim()) ?? ''
  const plain = firstLine.replace(/\s+/g, ' ').trim()
  if (!plain) return '未命名灵感'
  return plain.length > QUICK_IDEA_TITLE_MAX
    ? `${plain.slice(0, QUICK_IDEA_TITLE_MAX)}…`
    : plain
}

export function buildIdea(input: IdeaInput): Idea {
  const now = new Date().toISOString()
  return {
    id: makeIdeaId(),
    title: input.title.trim().slice(0, IDEA_TITLE_MAX),
    content: asText(input.content, IDEA_CONTENT_MAX).trim(),
    categoryId: asOptionalId(input.categoryId),
    tags: normalizeTags(input.tags),
    projectId: asOptionalId(input.projectId),
    isFavorite: asBool(input.isFavorite),
    status: 'open',
    convertedTaskId: null,
    createdAt: now,
    updatedAt: now,
  }
}

/** Merges an edit payload. Conversion state and the task link are NEVER
 *  touched here: editing a converted idea must not silently orphan its task. */
export function mergeIdea(idea: Idea, input: IdeaInput): Idea {
  return {
    ...idea,
    title: input.title.trim().slice(0, IDEA_TITLE_MAX),
    content: asText(input.content, IDEA_CONTENT_MAX).trim(),
    categoryId: asOptionalId(input.categoryId),
    tags: normalizeTags(input.tags),
    projectId: asOptionalId(input.projectId),
    isFavorite: asBool(input.isFavorite),
    updatedAt: new Date().toISOString(),
  }
}

function asStatus(value: unknown, convertedTaskId: string | null): IdeaStatus {
  if (value === 'converted' || value === 'open') return value
  // Legacy records have no status; a task link implies "converted".
  return convertedTaskId ? 'converted' : 'open'
}

/** Defensive hydration of persisted records. Never throws; returns null for
 *  anything that cannot be shown safely. Also accepts the phase-1 static
 *  quick-capture shape ({ id, content, createdAt: '刚刚' }) so a legacy
 *  payload can never produce a white screen. */
export function normalizeIdea(raw: unknown): Idea | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const content = asText(record.content, IDEA_CONTENT_MAX).trim()
  const rawTitle = asText(record.title, IDEA_TITLE_MAX).trim()
  const title = rawTitle || deriveQuickIdeaTitle(content)
  if (!content || !title) return null

  const fallback = new Date().toISOString()
  const createdAt = asTimestamp(record.createdAt, fallback)
  const convertedTaskId = asOptionalId(record.convertedTaskId)
  return {
    id: asId(record.id, makeIdeaId),
    title: title.slice(0, IDEA_TITLE_MAX),
    content,
    categoryId: asOptionalId(record.categoryId),
    tags: normalizeTags(record.tags),
    projectId: asOptionalId(record.projectId),
    isFavorite: asBool(record.isFavorite),
    status: asStatus(record.status, convertedTaskId),
    convertedTaskId,
    createdAt,
    updatedAt: asTimestamp(record.updatedAt, createdAt),
  }
}

export function normalizeIdeaCategory(raw: unknown): IdeaCategory | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const name = asText(record.name, 80).trim()
  if (!name) return null
  return {
    id: asId(record.id, makeIdeaCategoryId),
    name: name.slice(0, IDEA_CATEGORY_NAME_MAX),
    isDefault: asBool(record.isDefault),
    createdAt: asTimestamp(record.createdAt, new Date().toISOString()),
  }
}

export function buildIdeaCategory(name: string, isDefault = false): IdeaCategory {
  return {
    id: makeIdeaCategoryId(),
    name: name.trim().slice(0, IDEA_CATEGORY_NAME_MAX),
    isDefault,
    createdAt: new Date().toISOString(),
  }
}

/** A deterministic comparator with a stable createdAt tiebreak. */
export function compareIdeas(a: Idea, b: Idea, sort: IdeaSort): number {
  let result = 0
  switch (sort) {
    case 'created-desc':
      result = b.createdAt.localeCompare(a.createdAt)
      break
    case 'created-asc':
      result = a.createdAt.localeCompare(b.createdAt)
      break
    case 'title':
      result = a.title.localeCompare(b.title, 'zh-Hans-CN')
      break
    case 'updated-desc':
    default:
      result = b.updatedAt.localeCompare(a.updatedAt)
      break
  }
  return result || b.createdAt.localeCompare(a.createdAt)
}

/** Dashboard "最近记录" widget: strictly by createdAt, newest first. */
export function compareIdeasByCreated(a: Idea, b: Idea): number {
  return b.createdAt.localeCompare(a.createdAt) || b.updatedAt.localeCompare(a.updatedAt)
}
