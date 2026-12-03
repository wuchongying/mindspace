import type { Note, NoteCategory, NoteContentFormat, NoteInput, NoteSort } from '@/types'
import {
  NOTE_CATEGORY_NAME_MAX,
  NOTE_CONTENT_MAX,
  NOTE_EXCERPT_MAX,
  NOTE_TAG_MAX_LENGTH,
  NOTE_TAGS_MAX,
  NOTE_TITLE_MAX,
} from '@/config/notes'
import { extractPlainText, normalizeContentFormat } from './noteRichText'

/** Note-side model helpers, deliberately mirroring taskModel.ts / projectModel.ts:
 *  build / merge / hydrate / compare. Pure functions keep the store a thin
 *  orchestration layer, and make defensive hydration testable in isolation. */

let noteSequence = 0
export function makeNoteId(): string {
  noteSequence += 1
  return `n-${Date.now().toString(36)}-${noteSequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`
}

let categorySequence = 0
export function makeNoteCategoryId(): string {
  categorySequence += 1
  return `nc-${Date.now().toString(36)}-${categorySequence.toString(36)}-${Math.random()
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

/** Lowercase comparison is used for de-duplication, but the original casing is
 *  preserved for display. Empty / over-long tags are dropped, never crash. */
export function normalizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of input) {
    if (typeof raw !== 'string') continue
    const tag = raw.trim().slice(0, NOTE_TAG_MAX_LENGTH)
    if (!tag) continue
    const key = tag.toLocaleLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
    if (result.length >= NOTE_TAGS_MAX) break
  }
  return result
}

export function isValidNoteTitle(title: string): boolean {
  const trimmed = title.trim()
  return trimmed.length > 0 && trimmed.length <= NOTE_TITLE_MAX
}

export function isValidCategoryName(name: string): boolean {
  const trimmed = name.trim()
  return trimmed.length > 0 && trimmed.length <= NOTE_CATEGORY_NAME_MAX
}

/** A one-line plain preview for BOTH content formats. Rich HTML is reduced to
 *  text first, so a card can never show raw tags / Base64 payloads. */
export function makeExcerpt(content: string, format: NoteContentFormat = 'plain'): string {
  const plain = extractPlainText(content, format).replace(/\s+/g, ' ').trim()
  if (!plain) return '暂无正文内容'
  return plain.length > NOTE_EXCERPT_MAX ? `${plain.slice(0, NOTE_EXCERPT_MAX)}…` : plain
}

export function buildNote(input: NoteInput): Note {
  const now = new Date().toISOString()
  return {
    id: makeNoteId(),
    title: input.title.trim().slice(0, NOTE_TITLE_MAX),
    content: asText(input.content, NOTE_CONTENT_MAX),
    contentFormat: input.contentFormat ?? 'plain',
    categoryId: asOptionalId(input.categoryId),
    tags: normalizeTags(input.tags),
    projectId: asOptionalId(input.projectId),
    isFavorite: asBool(input.isFavorite),
    isPinned: asBool(input.isPinned),
    createdAt: now,
    updatedAt: now,
  }
}

/** Merges an edit payload, always touching `updatedAt`. `id` / `createdAt`
 *  never change. All fields come from the note form, so every field is applied. */
export function mergeNote(note: Note, input: NoteInput): Note {
  return {
    ...note,
    title: input.title.trim().slice(0, NOTE_TITLE_MAX),
    content: asText(input.content, NOTE_CONTENT_MAX),
    contentFormat: input.contentFormat ?? normalizeContentFormat(note.contentFormat, note.content),
    categoryId: asOptionalId(input.categoryId),
    tags: normalizeTags(input.tags),
    projectId: asOptionalId(input.projectId),
    isFavorite: asBool(input.isFavorite),
    isPinned: asBool(input.isPinned),
    updatedAt: new Date().toISOString(),
  }
}

/** Defensive hydration of persisted / imported records. Never throws; returns
 *  null for anything that cannot be shown safely. Also accepts the phase-1
 *  static demo shape (`excerpt` / `category` string) so no legacy payload
 *  breaks the page. */
export function normalizeNote(raw: unknown): Note | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const title = asText(record.title, 200).trim()
  if (!title) return null

  const fallback = new Date().toISOString()
  const createdAt = asTimestamp(record.createdAt, fallback)
  // Legacy static notes had an `excerpt` but no `content`.
  const content = record.content === undefined
    ? asText(record.excerpt, NOTE_CONTENT_MAX)
    : asText(record.content, NOTE_CONTENT_MAX)

  return {
    id: asId(record.id, makeNoteId),
    title: title.slice(0, NOTE_TITLE_MAX),
    content,
    contentFormat: normalizeContentFormat(record.contentFormat, content),
    categoryId: asOptionalId(record.categoryId),
    tags: normalizeTags(record.tags),
    projectId: asOptionalId(record.projectId),
    isFavorite: asBool(record.isFavorite),
    isPinned: asBool(record.isPinned),
    createdAt,
    updatedAt: asTimestamp(record.updatedAt, createdAt),
  }
}

export function normalizeCategory(raw: unknown): NoteCategory | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const name = asText(record.name, 80).trim()
  if (!name) return null
  const fallback = new Date().toISOString()
  return {
    id: asId(record.id, makeNoteCategoryId),
    name: name.slice(0, NOTE_CATEGORY_NAME_MAX),
    isDefault: asBool(record.isDefault),
    createdAt: asTimestamp(record.createdAt, fallback),
  }
}

export function buildCategory(name: string, isDefault = false): NoteCategory {
  return {
    id: makeNoteCategoryId(),
    name: name.trim().slice(0, NOTE_CATEGORY_NAME_MAX),
    isDefault,
    createdAt: new Date().toISOString(),
  }
}

/** Pinned notes always come first; within each group the chosen sort applies.
 *  A stable `createdAt` tiebreak keeps the order deterministic. */
export function compareNotes(a: Note, b: Note, sort: NoteSort): number {
  if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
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

/** Recent-notes widget: always by updatedAt (pinned does not reorder it), so
 *  "最近更新" literally means the most recently edited notes. */
export function compareByUpdated(a: Note, b: Note): number {
  return b.updatedAt.localeCompare(a.updatedAt) || b.createdAt.localeCompare(a.createdAt)
}
