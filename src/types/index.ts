/** Shared domain models.
 *  These are intentionally API-shaped so the local store can be swapped for
 *  a real data source in a later phase without touching the view layer. */

export type Priority = 'high' | 'medium' | 'low'

export type TaskStatus = 'todo' | 'in-progress' | 'completed'

export type TaskCategory = 'work' | 'study' | 'life' | 'other'

/** Phase 3: four explicit project lifecycle states. Progress is a separate,
 *  derived number and never mutates this field. */
export type ProjectStatus = 'planning' | 'in_progress' | 'completed' | 'paused'

/** Semantic color token. Extend freely when adding more playful accents. */
export type Tone = 'brand' | 'coral' | 'amber' | 'mint' | 'violet' | 'sky'

/** The single, unified task shape used by the store, the dashboard, /tasks
 *  and the project detail view.
 *  `projectId` was added in phase 3; older persisted tasks are hydrated to null. */
export interface Task {
  id: string
  title: string
  description: string
  category: TaskCategory
  priority: Priority
  status: TaskStatus
  /** Local calendar date `YYYY-MM-DD`, or null when no deadline is set. */
  dueDate: string | null
  /** Owning project id, or null when the task is unassigned. */
  projectId: string | null
  /** ISO timestamp. */
  createdAt: string
  /** ISO timestamp. */
  updatedAt: string
}

/** Payload for create / edit. Omitting optional fields keeps the call sites short.
 *  `projectId` is deliberately optional: the shared task form must not clear an
 *  existing link when the user edits a task from the global tasks page. */
export interface TaskInput {
  title: string
  description?: string
  category?: TaskCategory
  priority?: Priority
  status?: TaskStatus
  dueDate?: string | null
  projectId?: string | null
}

export type StatusFilter = 'all' | TaskStatus
export type PriorityFilter = 'all' | Priority

/** Phase 3 project record. `manualProgress` is only used when the project has
 *  no linked tasks; null means "not set" and falls back to 0. */
export interface Project {
  id: string
  name: string
  description: string
  /** Local calendar dates `YYYY-MM-DD`, or null when unset. */
  startDate: string | null
  endDate: string | null
  status: ProjectStatus
  /** null = the user never set a manual progress. */
  manualProgress: number | null
  /** Decorative accent reused by the dashboard; part of the existing design language. */
  tone: Tone
  /** ISO timestamp. */
  createdAt: string
  /** ISO timestamp. */
  updatedAt: string
}

export interface ProjectInput {
  name: string
  description?: string
  startDate?: string | null
  endDate?: string | null
  status?: ProjectStatus
  manualProgress?: number | null
  tone?: Tone
}

/** All derived numbers a project list / detail / dashboard card needs.
 *  Produced by one store getter so every surface shows identical progress. */
export interface ProjectSummary {
  project: Project
  /** Linked tasks drive this; otherwise manualProgress (or 0). */
  progress: number
  taskCount: number
  completedTaskCount: number
  inProgressTaskCount: number
  todoTaskCount: number
  /** true when no linked tasks exist and manualProgress is in effect. */
  usesManualProgress: boolean
}

export type ProjectStatusFilter = 'all' | ProjectStatus
export type ProjectProgressFilter = 'all' | 'not-started' | 'in-progress' | 'done'
export type ProjectSort = 'updated-desc' | 'created-desc' | 'created-asc' | 'name'

/* ---------- Phase 4: knowledge notes ---------- */

/** A note category. `isDefault` categories are seeded once on first run and
 *  cannot be deleted (only custom ones can). Renaming is allowed for both. */
export interface NoteCategory {
  id: string
  name: string
  isDefault: boolean
  /** ISO timestamp. */
  createdAt: string
}

/** Phase-5 content version marker. `plain` is the phase-4 text + tiny markup
 *  subset; `rich` is sanitized Tiptap HTML. Missing on legacy records — the
 *  model layer infers the format so old notes stay readable and editable. */
export type NoteContentFormat = 'plain' | 'rich'

/** The unified note record. `content` is either the legacy plain body or rich
 *  HTML, as indicated by `contentFormat`. Images live in IndexedDB: rich HTML
 *  only keeps a `mindspace:image/<id>` resource reference, never a Base64 blob.
 *  `categoryId: null` means uncategorized; `projectId: null` means no link. */
export interface Note {
  id: string
  title: string
  content: string
  contentFormat: NoteContentFormat
  categoryId: string | null
  tags: string[]
  projectId: string | null
  isFavorite: boolean
  isPinned: boolean
  /** ISO timestamp. */
  createdAt: string
  /** ISO timestamp. */
  updatedAt: string
}

/** Payload for create / edit. Every field is optional except the title, so a
 *  caller only submits what the form actually controls. */
export interface NoteInput {
  title: string
  content?: string
  contentFormat?: NoteContentFormat
  categoryId?: string | null
  tags?: string[]
  projectId?: string | null
  isFavorite?: boolean
  isPinned?: boolean
}

/** Derived view model for list cards, the detail page and the dashboard.
 *  Keeping the derived strings in one getter prevents three different
 *  "how do I show a category / preview" implementations from drifting apart. */
export interface NoteSummary {
  note: Note
  /** Human label of the owning category, or 未分类. */
  categoryName: string
  /** Human name of the linked project, or null when unlinked / project removed. */
  projectName: string | null
  /** One-line plain-text preview derived from `content`. */
  excerpt: string
  /** Full plain text of the body, used by keyword search (never raw HTML). */
  plainText: string
}

export type NoteSort = 'updated-desc' | 'created-desc' | 'created-asc' | 'title'

/** 'all' | 'uncategorized' | a real category id | 'favorite' | a real tag | 'all' | 'unlinked' | a project id */
export type NoteCategoryFilter = string
export type NoteTagFilter = string
export type NoteProjectFilter = string

/* ---------- Phase 5: ideas / inspiration capture ---------- */

/** 'open' = not converted yet; 'converted' = a real task has been created from
 *  this idea. The status is derived from `convertedTaskId` on legacy payloads. */
export type IdeaStatus = 'open' | 'converted'

/** Built-in idea categories are seeded once; custom ones can be added/renamed/
 *  removed. Deleting a category only clears ideas' categoryId — ideas survive. */
export interface IdeaCategory {
  id: string
  name: string
  isDefault: boolean
  /** ISO timestamp. */
  createdAt: string
}

/** The unified inspiration record. Text only (no rich text, no attachments).
 *  `categoryId: null` = uncategorized; `projectId: null` = no project link.
 *  `convertedTaskId` points at a real `Task.id` produced by the shared Tasks
 *  logic — there is deliberately NO second task model for ideas. The task may
 *  have been deleted later, so views must resolve it defensively. */
export interface Idea {
  id: string
  title: string
  content: string
  categoryId: string | null
  tags: string[]
  projectId: string | null
  isFavorite: boolean
  status: IdeaStatus
  convertedTaskId: string | null
  /** ISO timestamp. */
  createdAt: string
  /** ISO timestamp. */
  updatedAt: string
}

/** Payload for create / edit. Conversion fields are intentionally absent:
 *  editing an already-converted idea must never clear its task link. */
export interface IdeaInput {
  title: string
  content?: string
  categoryId?: string | null
  tags?: string[]
  projectId?: string | null
  isFavorite?: boolean
}

/** Derived view model shared by the list, detail page and dashboard widget. */
export interface IdeaSummary {
  idea: Idea
  categoryName: string
  projectName: string | null
  excerpt: string
  /** The live task, or null while open / when that task was later deleted. */
  convertedTask: Task | null
}

/** Result of turning an idea into a task. `replaced` is true only for an
 *  explicit re-conversion, where a second task is created on purpose. */
export interface IdeaConversionResult {
  task: Task
  idea: Idea
  replaced: boolean
}

export type IdeaSort = 'updated-desc' | 'created-desc' | 'created-asc' | 'title'
export type IdeaQuickFilter = 'all' | 'recent' | 'favorite' | 'converted' | 'open'
/** 'all' | 'uncategorized' | a real category id */
export type IdeaCategoryFilter = string
/** 'all' | a real tag */
export type IdeaTagFilter = string
/** 'all' | 'unlinked' | a real project id */
export type IdeaProjectFilter = string

export interface StatItem {
  key: string
  label: string
  eyebrow: string
  value: number
  hint: string
  tone: Tone
  icon: IconName
}

export type IconName =
  | 'overview'
  | 'tasks'
  | 'projects'
  | 'notes'
  | 'ideas'
  | 'settings'
  | 'plus'
  | 'arrow-right'
  | 'arrow-up-right'
  | 'menu'
  | 'close'
  | 'check'
  | 'clock'
  | 'calendar'
  | 'spark'
  | 'layers'
  | 'file'
  | 'chevron-left'
  | 'chevron-down'
  | 'edit'
  | 'trash'
  | 'search'
  | 'inbox'
  | 'alert'
  | 'link'
  | 'unlink'
  | 'star'
  | 'pin'
  | 'tag'
  | 'folder'
  | 'sort'
  | 'book-open'
  | 'list-bullet'
  | 'list-ordered'
  | 'quote'
  | 'code-block'
  | 'code-inline'
  | 'image'
  | 'minus'
  | 'maximize'
  | 'restore'
  | 'undo'
  | 'redo'
