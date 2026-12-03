import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import {
  createDemoCategories,
  createDemoIdeaCategories,
  createDemoIdeas,
  createDemoNotes,
  createDemoProjects,
  createDemoTasks,
} from '@/data/mock'
import { priorityLabels } from '@/config/tasks'
import { projectTones } from '@/config/projects'
import {
  defaultNoteCategories,
  NOTE_CATEGORIES_MAX,
  NOTE_CATEGORY_NAME_MAX,
  UNCATEGORIZED_LABEL,
} from '@/config/notes'
import {
  defaultIdeaCategories,
  IDEA_CATEGORIES_MAX,
  IDEA_CATEGORY_NAME_MAX,
  IDEA_RECENT_WINDOW_DAYS,
  UNCATEGORIZED_IDEA_LABEL,
} from '@/config/ideas'
import {
  buildTask,
  compareTasks,
  isValidTitle,
  mergeTask,
} from '@/utils/taskModel'
import {
  buildProject,
  computeProgress,
  isValidDateRange,
  isValidProjectName,
  mergeProject,
} from '@/utils/projectModel'
import {
  buildCategory,
  buildNote,
  compareByUpdated,
  isValidCategoryName,
  isValidNoteTitle,
  makeExcerpt,
  mergeNote,
} from '@/utils/noteModel'
import {
  buildIdea,
  buildIdeaCategory,
  compareIdeasByCreated,
  deriveQuickIdeaTitle,
  isValidIdeaContent,
  isValidIdeaTitle,
  makeIdeaExcerpt,
  mergeIdea,
} from '@/utils/ideaModel'
import { isOverdue, isToday, isValidDateISO } from '@/utils/date'
import { extractImageIds, extractPlainText } from '@/utils/noteRichText'
import { pruneUnusedImages } from '@/utils/imageStorage'
import { snapshotFromStore, type WorkspaceSnapshot } from '@/utils/storageRegistry'
import { applyUiPreferences, type Preferences } from '@/utils/preferences'
import { loadTaskSnapshot, persistTasks } from '@/utils/taskStorage'
import { loadProjectSnapshot, persistProjects } from '@/utils/projectStorage'
import {
  loadCategorySnapshot,
  loadNoteSnapshot,
  persistCategories,
  persistNotes,
} from '@/utils/noteStorage'
import {
  loadIdeaCategorySnapshot,
  loadIdeaSnapshot,
  persistIdeaCategories,
  persistIdeas,
} from '@/utils/ideaStorage'
import type {
  Idea,
  IdeaCategory,
  IdeaConversionResult,
  IdeaInput,
  IdeaSummary,
  Note,
  NoteCategory,
  NoteInput,
  NoteSummary,
  Project,
  ProjectInput,
  ProjectSummary,
  StatItem,
  Task,
  TaskInput,
  TaskStatus,
} from '@/types'

/** Kept as a store export so older imports keep working. */
export { priorityLabels }

const STORAGE_WARNING = '本地数据保存失败，请检查浏览器存储权限或可用空间。'
const RECENT_NOTE_WINDOW_DAYS = 7

/** Ensures the five built-in categories always exist (after a damaged payload
 *  or a user-cleared key) without ever resurrecting deleted custom ones.
 *  Existing default categories keep their (possibly renamed) label. */
function withDefaultCategories(list: NoteCategory[]): NoteCategory[] {
  const now = new Date().toISOString()
  const defaults = defaultNoteCategories.map((spec) => {
    const existing = list.find((item) => item.id === spec.id)
    return existing
      ? { ...existing, isDefault: true }
      : { ...spec, createdAt: now }
  })
  const defaultIds = new Set(defaultNoteCategories.map((item) => item.id))
  const customs = list
    .filter((item) => !defaultIds.has(item.id))
    .map((item) => ({ ...item, isDefault: false }))
  return [...defaults, ...customs]
}

/** Ensures the six built-in idea categories always exist, using the same
 *  self-healing rule as the note categories. */
function withDefaultIdeaCategories(list: IdeaCategory[]): IdeaCategory[] {
  const now = new Date().toISOString()
  const defaults = defaultIdeaCategories.map((spec) => {
    const existing = list.find((item) => item.id === spec.id)
    return existing ? { ...existing, isDefault: true } : { ...spec, createdAt: now }
  })
  const defaultIds = new Set(defaultIdeaCategories.map((item) => item.id))
  const customs = list
    .filter((item) => !defaultIds.has(item.id))
    .map((item) => ({ ...item, isDefault: false }))
  return [...defaults, ...customs]
}

/** Single source of truth for tasks, projects, notes, ideas and every derived
 *  number.
 *
 *  Phase 3 kept projects here because progress is derived from tasks × projects.
 *  Phase 4 keeps notes here for the same reason. Phase 5 keeps ideas here too:
 *  converting an idea must create a REAL task through the existing task action,
 *  and "delete a project but keep its tasks / notes / ideas" is a cross-entity
 *  invariant only trivial to guarantee inside one reactive scope. Views read
 *  getters; all writes go through the actions below and are persisted by six
 *  deep watchers (one per independent storage key). */
export const useWorkspaceStore = defineStore('workspace', () => {
  const taskSnapshot = loadTaskSnapshot()
  const projectSnapshot = loadProjectSnapshot()
  const noteSnapshot = loadNoteSnapshot()
  const categorySnapshot = loadCategorySnapshot()
  const ideaSnapshot = loadIdeaSnapshot()
  const ideaCategorySnapshot = loadIdeaCategorySnapshot()

  // Each key is independent. Demo data is seeded ONLY when a storage key has
  // never existed (or storage is blocked). A persisted empty array is respected
  // — clearing every task / project / note / idea must not bring demos back.
  const shouldSeedTasks = taskSnapshot.status === 'first-run' || taskSnapshot.status === 'unavailable'
  const shouldSeedProjects =
    projectSnapshot.status === 'first-run' || projectSnapshot.status === 'unavailable'
  const shouldSeedNotes = noteSnapshot.status === 'first-run' || noteSnapshot.status === 'unavailable'
  const shouldSeedIdeas = ideaSnapshot.status === 'first-run' || ideaSnapshot.status === 'unavailable'
  // A damaged / missing / blocked category payload is re-seeded with the demo
  // defaults; a valid persisted one is restored as-is (custom deletions stay
  // deleted) and only passed through the defaults guard for self-healing.
  const shouldSeedCategories = categorySnapshot.status !== 'restored'
  const shouldSeedIdeaCategories = ideaCategorySnapshot.status !== 'restored'
  const initialTasks = shouldSeedTasks ? createDemoTasks() : taskSnapshot.tasks
  const initialProjects = shouldSeedProjects ? createDemoProjects() : projectSnapshot.projects
  const initialNotes = shouldSeedNotes ? createDemoNotes() : noteSnapshot.notes
  const initialIdeas = shouldSeedIdeas ? createDemoIdeas() : ideaSnapshot.ideas
  const initialCategories = withDefaultCategories(
    shouldSeedCategories ? createDemoCategories() : categorySnapshot.categories,
  )
  const initialIdeaCategories = withDefaultIdeaCategories(
    shouldSeedIdeaCategories ? createDemoIdeaCategories() : ideaCategorySnapshot.categories,
  )

  const tasks = ref<Task[]>(initialTasks)
  const projects = ref<Project[]>(initialProjects)
  const notes = ref<Note[]>(initialNotes)
  const noteCategories = ref<NoteCategory[]>(initialCategories)
  const ideas = ref<Idea[]>(initialIdeas)
  const ideaCategories = ref<IdeaCategory[]>(initialIdeaCategories)

  const taskStorageError = ref<string | null>(
    taskSnapshot.status === 'unavailable' ? STORAGE_WARNING : null,
  )
  const projectStorageError = ref<string | null>(
    projectSnapshot.status === 'unavailable' ? STORAGE_WARNING : null,
  )
  const noteStorageError = ref<string | null>(
    noteSnapshot.status === 'unavailable' || categorySnapshot.status === 'unavailable'
      ? STORAGE_WARNING
      : null,
  )
  const ideaStorageError = ref<string | null>(
    ideaSnapshot.status === 'unavailable' || ideaCategorySnapshot.status === 'unavailable'
      ? STORAGE_WARNING
      : null,
  )
  const storageError = computed(
    () =>
      taskStorageError.value ??
      projectStorageError.value ??
      noteStorageError.value ??
      ideaStorageError.value,
  )

  // Repair dangling references once, before any watcher runs. A project or a
  // custom category may have been removed in an earlier session; notes / ideas
  // survive but must not point at a missing entity. This never deletes a
  // record. `convertedTaskId` is deliberately NOT cleared: a deleted task is a
  // legitimate state that the UI explains instead of silently rewriting.
  const categoryIds = new Set(initialCategories.map((item) => item.id))
  const ideaCategoryIds = new Set(initialIdeaCategories.map((item) => item.id))
  const projectIds = new Set(initialProjects.map((item) => item.id))
  let repaired = false
  let ideasRepaired = false
  for (const note of initialNotes) {
    if (note.projectId && !projectIds.has(note.projectId)) {
      note.projectId = null
      repaired = true
    }
    if (note.categoryId && !categoryIds.has(note.categoryId)) {
      note.categoryId = null
      repaired = true
    }
  }
  for (const idea of initialIdeas) {
    if (idea.projectId && !projectIds.has(idea.projectId)) {
      idea.projectId = null
      ideasRepaired = true
    }
    if (idea.categoryId && !ideaCategoryIds.has(idea.categoryId)) {
      idea.categoryId = null
      ideasRepaired = true
    }
  }

  // Write the baseline immediately: a first-run seed becomes the persisted
  // truth, a malformed payload is replaced with a valid list, and the
  // normalized category set plus repaired notes are written back once.
  if (
    taskSnapshot.status === 'first-run' ||
    taskSnapshot.status === 'invalid' ||
    taskSnapshot.needsMigration
  ) {
    // A phase-2 payload is upgraded in memory (projectId: null) and written
    // back once. No task content is changed, dropped or reset.
    if (!persistTasks(initialTasks)) taskStorageError.value = STORAGE_WARNING
  }
  if (projectSnapshot.status === 'first-run' || projectSnapshot.status === 'invalid') {
    if (!persistProjects(initialProjects)) projectStorageError.value = STORAGE_WARNING
  }
  if (
    noteSnapshot.status === 'first-run' ||
    noteSnapshot.status === 'invalid' ||
    noteSnapshot.needsMigration ||
    repaired
  ) {
    if (!persistNotes(initialNotes)) noteStorageError.value = STORAGE_WARNING
  }
  // The normalized sets (defaults healed / isDefault enforced / de-duplicated)
  // are written once regardless of status. They never change user content.
  if (!persistCategories(initialCategories)) noteStorageError.value = STORAGE_WARNING
  if (
    ideaSnapshot.status === 'first-run' ||
    ideaSnapshot.status === 'invalid' ||
    ideaSnapshot.needsMigration ||
    ideasRepaired
  ) {
    if (!persistIdeas(initialIdeas)) ideaStorageError.value = STORAGE_WARNING
  }
  if (!persistIdeaCategories(initialIdeaCategories)) {
    ideaStorageError.value = STORAGE_WARNING
  }

  watch(
    tasks,
    (value) => {
      const plain = value.map((task) => ({ ...task }))
      taskStorageError.value = persistTasks(plain) ? null : STORAGE_WARNING
    },
    { deep: true },
  )

  watch(
    projects,
    (value) => {
      const plain = value.map((project) => ({ ...project }))
      projectStorageError.value = persistProjects(plain) ? null : STORAGE_WARNING
    },
    { deep: true },
  )

  watch(
    notes,
    (value) => {
      const plain = value.map((note) => ({ ...note, tags: [...note.tags] }))
      noteStorageError.value = persistNotes(plain) ? null : STORAGE_WARNING
    },
    { deep: true },
  )

  watch(
    noteCategories,
    (value) => {
      const plain = value.map((category) => ({ ...category }))
      noteStorageError.value = persistCategories(plain) ? null : STORAGE_WARNING
    },
    { deep: true },
  )

  watch(
    ideas,
    (value) => {
      const plain = value.map((idea) => ({ ...idea, tags: [...idea.tags] }))
      ideaStorageError.value = persistIdeas(plain) ? null : STORAGE_WARNING
    },
    { deep: true },
  )

  watch(
    ideaCategories,
    (value) => {
      const plain = value.map((category) => ({ ...category }))
      ideaStorageError.value = persistIdeaCategories(plain) ? null : STORAGE_WARNING
    },
    { deep: true },
  )

  /* ---------- Phase 2: derived task data (unchanged contracts) ---------- */

  const totalTaskCount = computed(() => tasks.value.length)
  const completedTaskCount = computed(
    () => tasks.value.filter((task) => task.status === 'completed').length,
  )
  const pendingTaskCount = computed(
    () => tasks.value.filter((task) => task.status !== 'completed').length,
  )
  const todoTaskCount = computed(
    () => tasks.value.filter((task) => task.status === 'todo').length,
  )
  const inProgressTaskCount = computed(
    () => tasks.value.filter((task) => task.status === 'in-progress').length,
  )
  const overdueTaskCount = computed(
    () => tasks.value.filter((task) => isOverdue(task.dueDate, task.status)).length,
  )

  /** All tasks whose deadline is today, regardless of status. */
  const todayAllTasks = computed(() => tasks.value.filter((task) => isToday(task.dueDate)))
  /** Statistic "今日任务": due today AND still unfinished. */
  const todayPendingTasks = computed(() =>
    todayAllTasks.value.filter((task) => task.status !== 'completed'),
  )
  const todayTaskCount = computed(() => todayPendingTasks.value.length)
  const todayCompletedCount = computed(
    () => todayAllTasks.value.filter((task) => task.status === 'completed').length,
  )
  const overdueTasks = computed(() =>
    tasks.value.filter((task) => isOverdue(task.dueDate, task.status)),
  )
  /** "今日重点": due today or already overdue, still unfinished, max 4. */
  const focusTasks = computed(() =>
    [...todayPendingTasks.value, ...overdueTasks.value].sort(compareTasks).slice(0, 4),
  )
  const taskCompletion = computed(() =>
    todayAllTasks.value.length
      ? Math.round((todayCompletedCount.value / todayAllTasks.value.length) * 100)
      : 0,
  )

  /* ---------- Phase 3: derived project data ---------- */

  /** One pass over tasks builds every project's linked-task counts, then the
   *  shared pure rule turns them into a percentage. Reactive on both arrays. */
  const projectSummaries = computed<ProjectSummary[]>(() => {
    interface Bucket {
      total: number
      completed: number
      inProgress: number
      todo: number
    }
    const byProject = new Map<string, Bucket>()
    for (const task of tasks.value) {
      if (!task.projectId) continue
      let bucket = byProject.get(task.projectId)
      if (!bucket) {
        bucket = { total: 0, completed: 0, inProgress: 0, todo: 0 }
        byProject.set(task.projectId, bucket)
      }
      bucket.total += 1
      if (task.status === 'completed') bucket.completed += 1
      else if (task.status === 'in-progress') bucket.inProgress += 1
      else bucket.todo += 1
    }

    return projects.value.map((project) => {
      const bucket = byProject.get(project.id)
      const taskCount = bucket?.total ?? 0
      const completedTaskCount = bucket?.completed ?? 0
      return {
        project,
        taskCount,
        completedTaskCount,
        inProgressTaskCount: bucket?.inProgress ?? 0,
        todoTaskCount: bucket?.todo ?? 0,
        progress: computeProgress(taskCount, completedTaskCount, project.manualProgress),
        usesManualProgress: taskCount === 0,
      }
    })
  })

  const totalProjectCount = computed(() => projects.value.length)
  const inProgressProjectCount = computed(
    () => projects.value.filter((project) => project.status === 'in_progress').length,
  )
  const completedProjectCount = computed(
    () => projects.value.filter((project) => project.status === 'completed').length,
  )
  const planningProjectCount = computed(
    () => projects.value.filter((project) => project.status === 'planning').length,
  )
  const pausedProjectCount = computed(
    () => projects.value.filter((project) => project.status === 'paused').length,
  )
  const averageProjectProgress = computed(() => {
    const list = projectSummaries.value
    if (!list.length) return 0
    return Math.round(list.reduce((sum, item) => sum + item.progress, 0) / list.length)
  })

  /* ---------- Phase 4: derived note data ---------- */

  /** One pass builds every derived string (category / project / excerpt) so the
   *  list page, detail page and dashboard never disagree on how a note looks. */
  const noteSummaries = computed<NoteSummary[]>(() => {
    const categoryNames = new Map(noteCategories.value.map((item) => [item.id, item.name]))
    const projectNames = new Map(projects.value.map((item) => [item.id, item.name]))
    return notes.value.map((note) => {
      const plainText = extractPlainText(note.content, note.contentFormat)
      return {
        note,
        categoryName: note.categoryId
          ? (categoryNames.get(note.categoryId) ?? UNCATEGORIZED_LABEL)
          : UNCATEGORIZED_LABEL,
        projectName: note.projectId ? (projectNames.get(note.projectId) ?? null) : null,
        plainText,
        excerpt: makeExcerpt(note.content, note.contentFormat),
      }
    })
  })

  /** Dashboard "最近笔记": literally the most recently updated notes (pinned
   *  does not reorder this widget). Three rows keeps the phase-1 layout intact. */
  const recentNotes = computed<NoteSummary[]>(() =>
    [...noteSummaries.value].sort((a, b) => compareByUpdated(a.note, b.note)).slice(0, 3),
  )

  const totalNoteCount = computed(() => notes.value.length)
  const favoriteNoteCount = computed(() => notes.value.filter((note) => note.isFavorite).length)
  const pinnedNoteCount = computed(() => notes.value.filter((note) => note.isPinned).length)
  /** Statistic "最近新增": notes created within the last 7 days. */
  const recentNoteCount = computed(() => {
    const threshold = Date.now() - RECENT_NOTE_WINDOW_DAYS * 24 * 3600_000
    return notes.value.filter((note) => new Date(note.createdAt).getTime() >= threshold).length
  })
  const allNoteTags = computed(() => {
    const set = new Set<string>()
    for (const note of notes.value) for (const tag of note.tags) set.add(tag)
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  })
  /** Notes linked to a project — used by the delete confirmation copy. */
  function getNotesByProject(projectId: string): Note[] {
    return notes.value.filter((note) => note.projectId === projectId)
  }

  /* ---------- Phase 5: derived idea data ---------- */

  /** One pass builds every derived string (category / project / excerpt) plus
   *  the live converted task, so the list, detail page and dashboard never
   *  disagree. A task deleted after conversion resolves to null — the views
   *  show "任务已删除" rather than pretending the link still exists. */
  const ideaSummaries = computed<IdeaSummary[]>(() => {
    const categoryNames = new Map(ideaCategories.value.map((item) => [item.id, item.name]))
    const projectNames = new Map(projects.value.map((item) => [item.id, item.name]))
    const tasksById = new Map(tasks.value.map((item) => [item.id, item]))
    return ideas.value.map((idea) => ({
      idea,
      categoryName: idea.categoryId
        ? (categoryNames.get(idea.categoryId) ?? UNCATEGORIZED_IDEA_LABEL)
        : UNCATEGORIZED_IDEA_LABEL,
      projectName: idea.projectId ? (projectNames.get(idea.projectId) ?? null) : null,
      excerpt: makeIdeaExcerpt(idea.content),
      convertedTask: idea.convertedTaskId
        ? (tasksById.get(idea.convertedTaskId) ?? null)
        : null,
    }))
  })

  /** Dashboard "RECENTLY CAPTURED": literally the newest ideas by createdAt.
   *  Three rows keeps the phase-1 layout intact. */
  const recentIdeas = computed<IdeaSummary[]>(() =>
    [...ideaSummaries.value]
      .sort((a, b) => compareIdeasByCreated(a.idea, b.idea))
      .slice(0, 3),
  )

  const totalIdeaCount = computed(() => ideas.value.length)
  const favoriteIdeaCount = computed(
    () => ideas.value.filter((idea) => idea.isFavorite).length,
  )
  const convertedIdeaCount = computed(
    () => ideas.value.filter((idea) => idea.status === 'converted').length,
  )
  const openIdeaCount = computed(
    () => ideas.value.filter((idea) => idea.status === 'open').length,
  )
  /** Statistic "最近新增": ideas created within the last 7 days. */
  const recentIdeaCount = computed(() => {
    const threshold = Date.now() - IDEA_RECENT_WINDOW_DAYS * 24 * 3600_000
    return ideas.value.filter(
      (idea) => new Date(idea.createdAt).getTime() >= threshold,
    ).length
  })
  const allIdeaTags = computed(() => {
    const set = new Set<string>()
    for (const idea of ideas.value) for (const tag of idea.tags) set.add(tag)
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  })
  /** Ideas linked to a project — used by the delete confirmation copy and the
   *  lightweight "related ideas" entry on the project detail page. */
  function getIdeasByProject(projectId: string): Idea[] {
    return ideas.value.filter((idea) => idea.projectId === projectId)
  }

  /* ---------- Dashboard stat cards (layout unchanged since phase 1) ---------- */

  const stats = computed<StatItem[]>(() => [
    {
      key: 'today',
      label: '今日任务',
      eyebrow: "TODAY'S TASKS",
      value: todayTaskCount.value,
      hint: `共 ${todayAllTasks.value.length} 项今日安排`,
      tone: 'coral',
      icon: 'tasks',
    },
    {
      key: 'projects',
      label: '进行中项目',
      eyebrow: 'ACTIVE PROJECTS',
      value: inProgressProjectCount.value,
      hint: totalProjectCount.value ? `共 ${totalProjectCount.value} 个项目` : '还没有项目',
      tone: 'violet',
      icon: 'layers',
    },
    {
      key: 'completed',
      label: '已完成任务',
      eyebrow: 'COMPLETED',
      value: completedTaskCount.value,
      hint: '全部任务累计',
      tone: 'mint',
      icon: 'check',
    },
  ])

  /* ---------- Task lookup + actions ---------- */

  function getTaskById(id: string): Task | undefined {
    return tasks.value.find((task) => task.id === id)
  }

  /** Tasks linked to a project, used verbatim by the project detail view. */
  function getProjectTasks(projectId: string): Task[] {
    return tasks.value
      .filter((task) => task.projectId === projectId)
      .sort(compareTasks)
  }

  function addTask(input: TaskInput): Task | null {
    if (!isValidTitle(input.title)) return null
    const task = buildTask(input)
    tasks.value.unshift(task)
    return task
  }

  function updateTask(id: string, input: TaskInput): boolean {
    const index = tasks.value.findIndex((task) => task.id === id)
    if (index < 0 || !isValidTitle(input.title)) return false
    tasks.value[index] = mergeTask(tasks.value[index], input)
    return true
  }

  function deleteTask(id: string): boolean {
    const index = tasks.value.findIndex((task) => task.id === id)
    if (index < 0) return false
    tasks.value.splice(index, 1)
    return true
  }

  function setTaskStatus(id: string, status: TaskStatus): boolean {
    const task = getTaskById(id)
    if (!task || task.status === status) return false
    task.status = status
    task.updatedAt = new Date().toISOString()
    return true
  }

  /** Checkbox on the dashboard / task cards: complete ↔ reopen as 待办.
   *  Any explicit status can be set from the task page's status control. */
  function toggleTask(id: string): boolean {
    const task = getTaskById(id)
    if (!task) return false
    return setTaskStatus(id, task.status === 'completed' ? 'todo' : 'completed')
  }

  /** Assign or unassign a single task. Only `projectId` changes — the task is
   *  never deleted. Rejects a target id that does not exist to avoid dangling links. */
  function assignTaskToProject(taskId: string, projectId: string | null): boolean {
    const task = getTaskById(taskId)
    if (!task) return false
    if (projectId !== null && !getProjectById(projectId)) return false
    if (task.projectId === projectId) return false
    task.projectId = projectId
    task.updatedAt = new Date().toISOString()
    return true
  }

  function unassignTask(taskId: string): boolean {
    return assignTaskToProject(taskId, null)
  }

  /* ---------- Project lookup + actions ---------- */

  function getProjectById(id: string): Project | undefined {
    return projects.value.find((project) => project.id === id)
  }

  function getProjectSummary(id: string): ProjectSummary | undefined {
    return projectSummaries.value.find((item) => item.project.id === id)
  }

  /** Normalizes the date pair once so both validation and storage agree. */
  function normalizeProjectInput(input: ProjectInput): ProjectInput | null {
    if (!isValidProjectName(input.name)) return null
    const startDate = isValidDateISO(input.startDate) ? input.startDate : null
    const endDate = isValidDateISO(input.endDate) ? input.endDate : null
    if (!isValidDateRange(startDate, endDate)) return null
    return { ...input, startDate, endDate }
  }

  function addProject(input: ProjectInput): Project | null {
    const normalized = normalizeProjectInput(input)
    if (!normalized) return null
    const tone = normalized.tone ?? projectTones[projects.value.length % projectTones.length]
    const project = buildProject({ ...normalized, tone })
    projects.value.unshift(project)
    return project
  }

  function updateProject(id: string, input: ProjectInput): boolean {
    const index = projects.value.findIndex((project) => project.id === id)
    if (index < 0) return false
    const normalized = normalizeProjectInput(input)
    if (!normalized) return false
    // Preserve the stored tone when the form does not submit one.
    projects.value[index] = mergeProject(projects.value[index], {
      ...normalized,
      tone: normalized.tone ?? projects.value[index].tone,
    })
    return true
  }

  /** Deletes the project only. Linked tasks, notes AND ideas survive with their
   *  `projectId` cleared — no child record is ever removed by a project delete. */
  function deleteProject(id: string): boolean {
    const index = projects.value.findIndex((project) => project.id === id)
    if (index < 0) return false
    projects.value.splice(index, 1)
    for (const task of tasks.value) {
      if (task.projectId === id) {
        task.projectId = null
        task.updatedAt = new Date().toISOString()
      }
    }
    for (const note of notes.value) {
      if (note.projectId === id) note.projectId = null
    }
    for (const idea of ideas.value) {
      if (idea.projectId === id) {
        idea.projectId = null
        idea.updatedAt = new Date().toISOString()
      }
    }
    return true
  }

  /* ---------- Note lookup + actions ---------- */

  function getNoteById(id: string): Note | undefined {
    return notes.value.find((note) => note.id === id)
  }

  function getNoteSummary(id: string): NoteSummary | undefined {
    return noteSummaries.value.find((item) => item.note.id === id)
  }

  function getNoteCategoryById(id: string): NoteCategory | undefined {
    return noteCategories.value.find((item) => item.id === id)
  }

  /** Normalizes an input before create / edit: validates the title, resolves
   *  category / project references (dangling ids become null) and cleans tags. */
  function normalizeNoteInput(input: NoteInput): NoteInput | null {
    if (!isValidNoteTitle(input.title)) return null
    const categoryId =
      input.categoryId && getNoteCategoryById(input.categoryId) ? input.categoryId : null
    const projectId =
      input.projectId && getProjectById(input.projectId) ? input.projectId : null
    return { ...input, categoryId, projectId }
  }

  /** Image Blobs live outside the note payload. After any write we garbage
   *  collect resources that no note (and no unsaved session draft) references
   *  any more. This keeps IndexedDB small without ever deleting a used image,
   *  e.g. when the same picture is shared by two notes. */
  function cleanupOrphanImages() {
    const contents = notes.value.map((note) => note.content)
    try {
      for (let index = 0; index < sessionStorage.length; index += 1) {
        const key = sessionStorage.key(index)
        if (key?.startsWith('mindspace.noteDraft.')) {
          const raw = sessionStorage.getItem(key)
          if (raw) contents.push(raw)
        }
      }
    } catch {
      // sessionStorage may be blocked; drafts are best-effort anyway.
    }
    void pruneUnusedImages(extractImageIds(contents))
  }

  function addNote(input: NoteInput): Note | null {
    const normalized = normalizeNoteInput(input)
    if (!normalized) return null
    const note = buildNote(normalized)
    notes.value.unshift(note)
    cleanupOrphanImages()
    return note
  }

  function updateNote(id: string, input: NoteInput): boolean {
    const index = notes.value.findIndex((note) => note.id === id)
    if (index < 0) return false
    const normalized = normalizeNoteInput(input)
    if (!normalized) return false
    notes.value[index] = mergeNote(notes.value[index], normalized)
    cleanupOrphanImages()
    return true
  }

  function deleteNote(id: string): boolean {
    const index = notes.value.findIndex((note) => note.id === id)
    if (index < 0) return false
    notes.value.splice(index, 1)
    cleanupOrphanImages()
    return true
  }

  function toggleNoteFavorite(id: string): boolean {
    const note = getNoteById(id)
    if (!note) return false
    note.isFavorite = !note.isFavorite
    note.updatedAt = new Date().toISOString()
    return true
  }

  function toggleNotePin(id: string): boolean {
    const note = getNoteById(id)
    if (!note) return false
    note.isPinned = !note.isPinned
    note.updatedAt = new Date().toISOString()
    return true
  }

  /** Links / unlinks a note to a project. Only `projectId` changes; the note
   *  survives. Rejects unknown project ids so no dangling link can be created. */
  function assignNoteToProject(noteId: string, projectId: string | null): boolean {
    const note = getNoteById(noteId)
    if (!note) return false
    if (projectId !== null && !getProjectById(projectId)) return false
    if (note.projectId === projectId) return false
    note.projectId = projectId
    note.updatedAt = new Date().toISOString()
    return true
  }

  function unlinkNoteFromProject(noteId: string): boolean {
    return assignNoteToProject(noteId, null)
  }

  /* ---------- Note category actions ---------- */

  function addNoteCategory(name: string): NoteCategory | null {
    const trimmed = name.trim()
    if (!isValidCategoryName(trimmed)) return null
    if (noteCategories.value.length >= NOTE_CATEGORIES_MAX) return null
    const duplicate = noteCategories.value.some(
      (item) => item.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
    )
    if (duplicate) return null
    const category = buildCategory(trimmed, false)
    noteCategories.value.push(category)
    return category
  }

  /** Renaming is allowed for built-in and custom categories alike. */
  function renameNoteCategory(id: string, name: string): boolean {
    const category = getNoteCategoryById(id)
    const trimmed = name.trim()
    if (!category || !isValidCategoryName(trimmed)) return false
    const duplicate = noteCategories.value.some(
      (item) => item.id !== id && item.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
    )
    if (duplicate) return false
    category.name = trimmed.slice(0, NOTE_CATEGORY_NAME_MAX)
    return true
  }

  /** Deletes a CUSTOM category only. Its notes are not deleted — they become
   *  uncategorized (`categoryId = null`). Built-in categories are protected. */
  function deleteNoteCategory(id: string): boolean {
    const index = noteCategories.value.findIndex((item) => item.id === id)
    if (index < 0 || noteCategories.value[index].isDefault) return false
    noteCategories.value.splice(index, 1)
    for (const note of notes.value) {
      if (note.categoryId === id) note.categoryId = null
    }
    return true
  }

  /* ---------- Phase 5: idea lookup + actions ---------- */

  function getIdeaById(id: string): Idea | undefined {
    return ideas.value.find((idea) => idea.id === id)
  }

  function getIdeaSummary(id: string): IdeaSummary | undefined {
    return ideaSummaries.value.find((item) => item.idea.id === id)
  }

  function getIdeaCategoryById(id: string): IdeaCategory | undefined {
    return ideaCategories.value.find((item) => item.id === id)
  }

  /** Validates title + body and resolves category / project references:
   *  dangling ids become null, so no broken link can be created. */
  function normalizeIdeaInput(input: IdeaInput): IdeaInput | null {
    if (!isValidIdeaTitle(input.title)) return null
    if (!isValidIdeaContent(input.content ?? '')) return null
    const categoryId =
      input.categoryId && getIdeaCategoryById(input.categoryId) ? input.categoryId : null
    const projectId =
      input.projectId && getProjectById(input.projectId) ? input.projectId : null
    return { ...input, categoryId, projectId }
  }

  function createIdea(input: IdeaInput): Idea | null {
    const normalized = normalizeIdeaInput(input)
    if (!normalized) return null
    const idea = buildIdea(normalized)
    ideas.value.unshift(idea)
    return idea
  }

  /** Editing never touches `status` / `convertedTaskId`: a converted idea that
   *  is renamed keeps its link to the real task. */
  function updateIdea(id: string, input: IdeaInput): boolean {
    const index = ideas.value.findIndex((idea) => idea.id === id)
    if (index < 0) return false
    const normalized = normalizeIdeaInput(input)
    if (!normalized) return false
    ideas.value[index] = mergeIdea(ideas.value[index], normalized)
    return true
  }

  /** Deleting an idea never deletes the task it produced. */
  function deleteIdea(id: string): boolean {
    const index = ideas.value.findIndex((idea) => idea.id === id)
    if (index < 0) return false
    ideas.value.splice(index, 1)
    return true
  }

  function toggleIdeaFavorite(id: string): boolean {
    const idea = getIdeaById(id)
    if (!idea) return false
    idea.isFavorite = !idea.isFavorite
    idea.updatedAt = new Date().toISOString()
    return true
  }

  /** Links / unlinks an idea to a project. Only `projectId` changes. */
  function assignIdeaToProject(ideaId: string, projectId: string | null): boolean {
    const idea = getIdeaById(ideaId)
    if (!idea) return false
    if (projectId !== null && !getProjectById(projectId)) return false
    if (idea.projectId === projectId) return false
    idea.projectId = projectId
    idea.updatedAt = new Date().toISOString()
    return true
  }

  function unlinkIdeaFromProject(ideaId: string): boolean {
    return assignIdeaToProject(ideaId, null)
  }

  /** Phase-1 dashboard quick capture. The `addIdea(content)` signature is kept
   *  so the widget contract is unchanged, but it now writes a REAL persisted
   *  idea instead of a capped in-memory list of four strings. */
  function addIdea(content: string): boolean {
    const text = content.trim()
    if (!text) return false
    return createIdea({ title: deriveQuickIdeaTitle(text), content: text }) !== null
  }

  /* ---------- Phase 5: idea → task conversion (core feature) ---------- */

  /** Creates a REAL task via the existing `addTask()` action — the same
   *  validation, `buildTask()` model, persistence watcher and derived stats
   *  used everywhere else. There is no second task data structure.
   *
   *  Guard: an already-converted idea is refused unless `force` is true, which
   *  the UI only passes from an explicit "重新转化" action. Re-conversion
   *  creates an additional task and repoints the link; no task is deleted.
   *  The idea itself is kept in both cases. */
  function convertIdeaToTask(
    ideaId: string,
    input: TaskInput,
    force = false,
  ): IdeaConversionResult | null {
    const idea = getIdeaById(ideaId)
    if (!idea) return null
    const alreadyConverted = idea.status === 'converted' && idea.convertedTaskId !== null
    if (alreadyConverted && !force) return null
    const task = addTask(input)
    if (!task) return null
    idea.status = 'converted'
    idea.convertedTaskId = task.id
    idea.updatedAt = new Date().toISOString()
    return { task, idea, replaced: alreadyConverted }
  }

  /* ---------- Phase 5: idea category actions ---------- */

  function addIdeaCategory(name: string): IdeaCategory | null {
    const trimmed = name.trim()
    if (!trimmed || trimmed.length > IDEA_CATEGORY_NAME_MAX) return null
    if (ideaCategories.value.length >= IDEA_CATEGORIES_MAX) return null
    const duplicate = ideaCategories.value.some(
      (item) => item.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
    )
    if (duplicate) return null
    const category = buildIdeaCategory(trimmed, false)
    ideaCategories.value.push(category)
    return category
  }

  function renameIdeaCategory(id: string, name: string): boolean {
    const category = getIdeaCategoryById(id)
    const trimmed = name.trim()
    if (!category || !trimmed || trimmed.length > IDEA_CATEGORY_NAME_MAX) return false
    const duplicate = ideaCategories.value.some(
      (item) => item.id !== id && item.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
    )
    if (duplicate) return false
    category.name = trimmed
    return true
  }

  /** Deletes a CUSTOM category only. Its ideas are not deleted — they become
   *  uncategorized. Built-in categories are protected. */
  function deleteIdeaCategory(id: string): boolean {
    const index = ideaCategories.value.findIndex((item) => item.id === id)
    if (index < 0 || ideaCategories.value[index].isDefault) return false
    ideaCategories.value.splice(index, 1)
    for (const idea of ideas.value) {
      if (idea.categoryId === id) {
        idea.categoryId = null
        idea.updatedAt = new Date().toISOString()
      }
    }
    return true
  }

  /* ---------- Phase 6: whole-workspace snapshot for backup / restore ---------- */

  /** Plain (non-reactive) copy of the live state. Export always reads from
   *  here — the Pinia store is the single source of truth. */
  function captureWorkspaceSnapshot(): WorkspaceSnapshot {
    return snapshotFromStore({
      tasks: tasks.value,
      projects: projects.value,
      notes: notes.value,
      noteCategories: noteCategories.value,
      ideas: ideas.value,
      ideaCategories: ideaCategories.value,
    })
  }

  /** Replaces all six refs in ONE synchronous block. Watchers are async, so
   *  they fire once with the complete new state — no intermediate payload can
   *  be persisted. Derived getters, the dashboard and all five modules update
   *  immediately without a page reload. */
  function applyWorkspaceSnapshot(snapshot: WorkspaceSnapshot, preferences?: Preferences) {
    tasks.value = snapshot.tasks.map((item) => ({ ...item }))
    projects.value = snapshot.projects.map((item) => ({ ...item }))
    notes.value = snapshot.notes.map((item) => ({ ...item, tags: [...item.tags] }))
    noteCategories.value = snapshot.noteCategories.map((item) => ({ ...item }))
    ideas.value = snapshot.ideas.map((item) => ({ ...item, tags: [...item.tags] }))
    ideaCategories.value = snapshot.ideaCategories.map((item) => ({ ...item }))
    if (preferences) applyUiPreferences(preferences.ui)
  }

  /* ---------- Misc ---------- */

  function dismissStorageError() {
    taskStorageError.value = null
    projectStorageError.value = null
    noteStorageError.value = null
    ideaStorageError.value = null
  }

  return {
    tasks,
    projects,
    notes,
    noteCategories,
    ideas,
    ideaCategories,
    stats,
    storageError,
    totalTaskCount,
    completedTaskCount,
    pendingTaskCount,
    todoTaskCount,
    inProgressTaskCount,
    overdueTaskCount,
    todayAllTasks,
    todayPendingTasks,
    todayTaskCount,
    todayCompletedCount,
    overdueTasks,
    focusTasks,
    taskCompletion,
    projectSummaries,
    totalProjectCount,
    inProgressProjectCount,
    completedProjectCount,
    planningProjectCount,
    pausedProjectCount,
    averageProjectProgress,
    noteSummaries,
    recentNotes,
    totalNoteCount,
    favoriteNoteCount,
    pinnedNoteCount,
    recentNoteCount,
    allNoteTags,
    ideaSummaries,
    recentIdeas,
    totalIdeaCount,
    favoriteIdeaCount,
    convertedIdeaCount,
    openIdeaCount,
    recentIdeaCount,
    allIdeaTags,
    getTaskById,
    getProjectTasks,
    addTask,
    updateTask,
    deleteTask,
    setTaskStatus,
    toggleTask,
    assignTaskToProject,
    unassignTask,
    getProjectById,
    getProjectSummary,
    addProject,
    updateProject,
    deleteProject,
    getNotesByProject,
    getNoteById,
    getNoteSummary,
    getNoteCategoryById,
    addNote,
    updateNote,
    deleteNote,
    toggleNoteFavorite,
    toggleNotePin,
    assignNoteToProject,
    unlinkNoteFromProject,
    addNoteCategory,
    renameNoteCategory,
    deleteNoteCategory,
    getIdeasByProject,
    getIdeaById,
    getIdeaSummary,
    getIdeaCategoryById,
    createIdea,
    updateIdea,
    deleteIdea,
    toggleIdeaFavorite,
    assignIdeaToProject,
    unlinkIdeaFromProject,
    convertIdeaToTask,
    addIdeaCategory,
    renameIdeaCategory,
    deleteIdeaCategory,
    addIdea,
    cleanupNoteImages: cleanupOrphanImages,
    captureWorkspaceSnapshot,
    applyWorkspaceSnapshot,
    dismissStorageError,
  }
})
