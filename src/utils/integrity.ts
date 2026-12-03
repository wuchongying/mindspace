/** Phase 6 cross-module consistency checks.
 *
 *  Rule: never delete a user record to make a number look clean. Only dangling
 *  *references* are repairable, and even those are only changed when the user
 *  explicitly clicks "修复". Everything else is reported as warning / error. */

import { extractImageIds } from './noteRichText'
import { COLLECTION_SPECS, readEnvelope, type WorkspaceSnapshot } from './storageRegistry'

export type IssueSeverity = 'repairable' | 'warning' | 'error'

export interface IntegrityIssue {
  code: string
  label: string
  detail: string
  severity: IssueSeverity
  count: number
}

export interface IntegrityReport {
  checkedAt: string
  issues: IntegrityIssue[]
  repairableCount: number
  warningCount: number
  errorCount: number
  ok: boolean
  /** Image ids referenced by any note body or unsaved draft. */
  referencedImageIds: Set<string>
  /** Stored images nobody references. Deleting them is a separate, confirmed action. */
  orphanImageIds: string[]
}

/** Notes are the only records that reference image resources. Drafts are
 *  included so an in-progress edit can never cause its image to be pruned. */
export function collectReferencedImageIds(
  snapshot: WorkspaceSnapshot,
  drafts: Record<string, string> = {},
): Set<string> {
  return extractImageIds([
    ...snapshot.notes.map((note) => note.content),
    ...Object.values(drafts),
  ])
}

function duplicateIds(items: { id: string }[]): string[] {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const item of items) {
    if (seen.has(item.id)) duplicates.add(item.id)
    seen.add(item.id)
  }
  return [...duplicates]
}

function hasInvalidTimestamp(value: string): boolean {
  return typeof value !== 'string' || Number.isNaN(Date.parse(value))
}

/** Compares the persisted envelope with the live Pinia state by id set. A
 *  mismatch is repairable by rewriting the store (the single source of truth). */
function storageOutOfSync(snapshot: WorkspaceSnapshot): boolean {
  return COLLECTION_SPECS.some((spec) => {
    const list = readEnvelope(spec)
    if (!list) return true
    const live = snapshot[spec.key] as unknown as { id: string }[]
    if (list.length !== live.length) return true
    const persistedIds = new Set(
      list.map((item) => (item && typeof item === 'object' ? String((item as { id?: unknown }).id ?? '') : '')),
    )
    return live.some((item) => !persistedIds.has(item.id))
  })
}

export function runIntegrityCheck(
  snapshot: WorkspaceSnapshot,
  storedImageIds: Set<string>,
  drafts: Record<string, string> = {},
): IntegrityReport {
  const issues: IntegrityIssue[] = []
  const projectIds = new Set(snapshot.projects.map((item) => item.id))
  const noteCategoryIds = new Set(snapshot.noteCategories.map((item) => item.id))
  const ideaCategoryIds = new Set(snapshot.ideaCategories.map((item) => item.id))
  const taskIds = new Set(snapshot.tasks.map((item) => item.id))

  const danglingProjectRefs =
    snapshot.tasks.filter((item) => item.projectId && !projectIds.has(item.projectId)).length +
    snapshot.notes.filter((item) => item.projectId && !projectIds.has(item.projectId)).length +
    snapshot.ideas.filter((item) => item.projectId && !projectIds.has(item.projectId)).length
  if (danglingProjectRefs) {
    issues.push({
      code: 'dangling-project',
      label: '关联了不存在的项目',
      detail: '任务、笔记或灵感的 projectId 指向已不存在的项目。可安全修复：只清空该关联，记录本身保留。',
      severity: 'repairable',
      count: danglingProjectRefs,
    })
  }

  const danglingCategoryRefs =
    snapshot.notes.filter((item) => item.categoryId && !noteCategoryIds.has(item.categoryId)).length +
    snapshot.ideas.filter((item) => item.categoryId && !ideaCategoryIds.has(item.categoryId)).length
  if (danglingCategoryRefs) {
    issues.push({
      code: 'dangling-category',
      label: '关联了不存在的分类',
      detail: '笔记或灵感的 categoryId 指向已删除的分类。可安全修复：置为「未分类」，内容不变。',
      severity: 'repairable',
      count: danglingCategoryRefs,
    })
  }

  const brokenConversions = snapshot.ideas.filter(
    (item) => item.convertedTaskId && !taskIds.has(item.convertedTaskId),
  ).length
  if (brokenConversions) {
    issues.push({
      code: 'broken-conversion',
      label: '转化任务已被删除',
      detail: '这些灵感仍标记为「已转化」，但对应任务已不存在。修复会清除失效的任务关联并恢复为「未转化」，不会删除灵感或任务。',
      severity: 'repairable',
      count: brokenConversions,
    })
  }

  if (storageOutOfSync(snapshot)) {
    issues.push({
      code: 'storage-sync',
      label: '本地存储与当前数据不一致',
      detail: 'localStorage 中的记录与 Pinia 状态不完全一致。修复会以当前界面数据为准重新写入本地存储。',
      severity: 'repairable',
      count: 1,
    })
  }

  const duplicates =
    duplicateIds(snapshot.tasks).length +
    duplicateIds(snapshot.projects).length +
    duplicateIds(snapshot.notes).length +
    duplicateIds(snapshot.noteCategories).length +
    duplicateIds(snapshot.ideas).length +
    duplicateIds(snapshot.ideaCategories).length
  if (duplicates) {
    issues.push({
      code: 'duplicate-id',
      label: '存在重复 ID',
      detail: '同一集合中出现重复 ID，可能导致编辑或关联指向错误记录。为避免数据丢失，系统不会自动删除，请手动检查。',
      severity: 'error',
      count: duplicates,
    })
  }

  const invalidFields =
    snapshot.tasks.filter((item) => !item.id || !item.title.trim() || hasInvalidTimestamp(item.createdAt)).length +
    snapshot.projects.filter((item) => !item.id || !item.name.trim() || hasInvalidTimestamp(item.createdAt)).length +
    snapshot.notes.filter((item) => !item.id || !item.title.trim() || !Array.isArray(item.tags) || hasInvalidTimestamp(item.createdAt)).length +
    snapshot.ideas.filter((item) => !item.id || !item.title.trim() || !Array.isArray(item.tags) || hasInvalidTimestamp(item.createdAt)).length
  if (invalidFields) {
    issues.push({
      code: 'missing-field',
      label: '关键字段缺失或异常',
      detail: '存在标题为空、时间无效或标签格式异常的记录。系统不会自动删除，请手动编辑修正。',
      severity: 'error',
      count: invalidFields,
    })
  }

  const referencedImageIds = collectReferencedImageIds(snapshot, drafts)
  const missingImages = [...referencedImageIds].filter((id) => !storedImageIds.has(id))
  if (missingImages.length) {
    issues.push({
      code: 'missing-image',
      label: '笔记引用的图片资源缺失',
      detail: `有 ${missingImages.length} 张图片在 IndexedDB 中找不到，笔记会显示占位提示。正文不会被删除；如果备份中包含这些图片，可通过恢复补齐。`,
      severity: 'warning',
      count: missingImages.length,
    })
  }

  const orphanImageIds = [...storedImageIds].filter((id) => !referencedImageIds.has(id))
  if (orphanImageIds.length) {
    issues.push({
      code: 'orphan-image',
      label: '存在无引用的图片资源',
      detail: '这些图片没有被任何笔记或草稿引用，可以单独清理（需二次确认）。清理不会影响笔记正文。',
      severity: 'warning',
      count: orphanImageIds.length,
    })
  }

  const repairableCount = issues.filter((item) => item.severity === 'repairable').length
  const warningCount = issues.filter((item) => item.severity === 'warning').length
  const errorCount = issues.filter((item) => item.severity === 'error').length
  return {
    checkedAt: new Date().toISOString(),
    issues,
    repairableCount,
    warningCount,
    errorCount,
    ok: repairableCount === 0 && warningCount === 0 && errorCount === 0,
    referencedImageIds,
    orphanImageIds,
  }
}

/** Only safe, non-destructive repairs. Returns a NEW snapshot; nothing is
 *  written until the caller explicitly applies it through the store. */
export function repairSafeIssues(snapshot: WorkspaceSnapshot): {
  snapshot: WorkspaceSnapshot
  fixed: number
} {
  const projectIds = new Set(snapshot.projects.map((item) => item.id))
  const noteCategoryIds = new Set(snapshot.noteCategories.map((item) => item.id))
  const ideaCategoryIds = new Set(snapshot.ideaCategories.map((item) => item.id))
  const taskIds = new Set(snapshot.tasks.map((item) => item.id))
  let fixed = 0

  const next: WorkspaceSnapshot = {
    tasks: snapshot.tasks.map((item) => ({ ...item })),
    projects: snapshot.projects.map((item) => ({ ...item })),
    notes: snapshot.notes.map((item) => ({ ...item, tags: [...item.tags] })),
    noteCategories: snapshot.noteCategories.map((item) => ({ ...item })),
    ideas: snapshot.ideas.map((item) => ({ ...item, tags: [...item.tags] })),
    ideaCategories: snapshot.ideaCategories.map((item) => ({ ...item })),
  }

  for (const task of next.tasks) {
    if (task.projectId && !projectIds.has(task.projectId)) {
      task.projectId = null
      fixed += 1
    }
  }
  for (const note of next.notes) {
    if (note.projectId && !projectIds.has(note.projectId)) {
      note.projectId = null
      fixed += 1
    }
    if (note.categoryId && !noteCategoryIds.has(note.categoryId)) {
      note.categoryId = null
      fixed += 1
    }
  }
  for (const idea of next.ideas) {
    if (idea.projectId && !projectIds.has(idea.projectId)) {
      idea.projectId = null
      fixed += 1
    }
    if (idea.categoryId && !ideaCategoryIds.has(idea.categoryId)) {
      idea.categoryId = null
      fixed += 1
    }
    if (idea.convertedTaskId && !taskIds.has(idea.convertedTaskId)) {
      idea.convertedTaskId = null
      idea.status = 'open'
      fixed += 1
    }
  }
  return { snapshot: next, fixed }
}
