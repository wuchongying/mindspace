import type {
  ProjectProgressFilter,
  ProjectSort,
  ProjectStatus,
  ProjectStatusFilter,
  Tone,
} from '@/types'

/** One place for every project-related label/option. Views never hardcode these.
 *  Tag classes reuse the phase-2 primitives in base.css — no new design language. */

export const projectStatusOptions: { value: ProjectStatus; label: string }[] = [
  { value: 'planning', label: '计划中' },
  { value: 'in_progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
  { value: 'paused', label: '已暂停' },
]

export const projectStatusLabels: Record<ProjectStatus, string> = {
  planning: '计划中',
  in_progress: '进行中',
  completed: '已完成',
  paused: '已暂停',
}

/** Maps onto the existing shared pill primitives. */
export const projectStatusTagClass: Record<ProjectStatus, string> = {
  planning: 'tag--neutral',
  in_progress: 'tag--progress',
  completed: 'tag--done',
  paused: 'tag--medium',
}

export const projectStatusFilterOptions: { value: ProjectStatusFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'planning', label: '计划中' },
  { value: 'in_progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
  { value: 'paused', label: '已暂停' },
]

export const projectProgressFilterOptions: { value: ProjectProgressFilter; label: string }[] = [
  { value: 'all', label: '全部进度' },
  { value: 'not-started', label: '尚未开始 · 0%' },
  { value: 'in-progress', label: '推进中 · 1–99%' },
  { value: 'done', label: '已完成 · 100%' },
]

export const projectSortOptions: { value: ProjectSort; label: string }[] = [
  { value: 'updated-desc', label: '最近更新' },
  { value: 'created-desc', label: '最近创建' },
  { value: 'created-asc', label: '最早创建' },
  { value: 'name', label: '按名称' },
]

/** Rotating accents for newly created projects, matching the dashboard palette. */
export const projectTones: Tone[] = ['brand', 'mint', 'amber', 'violet', 'sky', 'coral']

export const projectStatusTone: Record<ProjectStatus, Tone> = {
  planning: 'sky',
  in_progress: 'brand',
  completed: 'mint',
  paused: 'amber',
}
