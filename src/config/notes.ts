import type { NoteCategory, NoteSort, Tone } from '@/types'

/** Phase 4 note configuration. Views never hardcode labels or option values —
 *  everything note-related lives here, mirroring config/tasks.ts and projects.ts.
 *  Tag classes reuse the shared primitives in base.css; no new design language. */

/** The five built-in categories. `isDefault: true` protects them from deletion.
 *  Renaming is allowed; ids are fixed so demo notes and persisted notes keep
 *  pointing at a stable category. */
export const defaultNoteCategories: Omit<NoteCategory, 'createdAt'>[] = [
  { id: 'nc-work', name: '工作记录', isDefault: true },
  { id: 'nc-tech', name: '技术学习', isDefault: true },
  { id: 'nc-project', name: '项目资料', isDefault: true },
  { id: 'nc-idea', name: '灵感想法', isDefault: true },
  { id: 'nc-life', name: '生活记录', isDefault: true },
]

export const UNCATEGORIZED_LABEL = '未分类'
export const UNLINKED_PROJECT_LABEL = '未关联项目'

export const noteSortOptions: { value: NoteSort; label: string }[] = [
  { value: 'updated-desc', label: '最近更新' },
  { value: 'created-desc', label: '最近创建' },
  { value: 'created-asc', label: '最早创建' },
  { value: 'title', label: '按标题' },
]

/** Rotating accents for note icon tiles (same palette the dashboard uses). */
export const noteTones: Tone[] = ['sky', 'violet', 'mint', 'amber', 'coral', 'brand']

/** Validation limits shared by the form, the model and the store. */
export const NOTE_TITLE_MAX = 80
/** Raised for the rich editor: formatting tags add overhead and long notes
 *  should not be truncated. Images are NOT part of this budget (IndexedDB). */
export const NOTE_CONTENT_MAX = 60000
export const NOTE_TAG_MAX_LENGTH = 20
export const NOTE_TAGS_MAX = 12
export const NOTE_CATEGORY_NAME_MAX = 20
export const NOTE_CATEGORIES_MAX = 30
export const NOTE_EXCERPT_MAX = 90

/** Local image limits. Files are downscaled before being written to IndexedDB. */
export const IMAGE_MAX_FILE_SIZE = 12 * 1024 * 1024
export const IMAGE_MAX_DIMENSION = 1600
export const IMAGE_MAX_STORED_SIZE = 1.2 * 1024 * 1024

/** Debounce for the session-only editor draft (avoids frequent writes). */
export const NOTE_DRAFT_DEBOUNCE_MS = 1200
