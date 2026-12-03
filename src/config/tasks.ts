import type { Priority, StatusFilter, TaskCategory, TaskStatus } from '@/types'

/** One place for every task-related label/option. Views never hardcode these. */
export const categoryOptions: { value: TaskCategory; label: string }[] = [
  { value: 'work', label: '工作' },
  { value: 'study', label: '学习' },
  { value: 'life', label: '生活' },
  { value: 'other', label: '其他' },
]

export const categoryLabels: Record<TaskCategory, string> = {
  work: '工作',
  study: '学习',
  life: '生活',
  other: '其他',
}

export const priorityOptions: { value: Priority; label: string }[] = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' },
]

export const priorityLabels: Record<Priority, string> = {
  high: '高优先级',
  medium: '中优先级',
  low: '低优先级',
}

export const priorityShortLabels: Record<Priority, string> = {
  high: '高',
  medium: '中',
  low: '低',
}

export const statusOptions: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: '待办' },
  { value: 'in-progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
]

export const statusLabels: Record<TaskStatus, string> = {
  todo: '待办',
  'in-progress': '进行中',
  completed: '已完成',
}

export const statusFilterOptions: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: '全部任务' },
  { value: 'todo', label: '待办' },
  { value: 'in-progress', label: '进行中' },
  { value: 'completed', label: '已完成' },
]
