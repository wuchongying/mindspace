import type { IconName } from '@/types'

export interface NavItem {
  name: string
  path: string
  label: string
  eyebrow: string
  icon: IconName
  description: string
  highlights: string[]
  /** true = a real view exists; false = unified placeholder for phase 2. */
  ready: boolean
}

/** WORKSPACE group — the single source of truth for sidebar + router meta. */
export const workspaceNav: NavItem[] = [
  {
    name: 'overview',
    path: '/',
    label: '总览',
    eyebrow: 'OVERVIEW',
    icon: 'overview',
    description: '一页看清今天的节奏：重点任务、项目进度与最近的想法。',
    highlights: [],
    ready: true,
  },
  {
    name: 'tasks',
    path: '/tasks',
    label: '任务',
    eyebrow: 'TASKS',
    icon: 'tasks',
    description: '把每件事情安排好，一步一步完成。',
    highlights: [],
    ready: true,
  },
  {
    name: 'projects',
    path: '/projects',
    label: '项目',
    eyebrow: 'PROJECTS',
    icon: 'projects',
    description: '为每一件长期的事留一个位置，看得见它走到了哪里。',
    highlights: [],
    ready: true,
  },
  {
    name: 'notes',
    path: '/notes',
    label: '笔记',
    eyebrow: 'NOTES',
    icon: 'notes',
    description: '沉淀读过、想过、写过的东西，让知识可以被再次找到。',
    highlights: ['分类与标签体系', '全文检索', '轻量排版阅读'],
    ready: true,
  },
  {
    name: 'ideas',
    path: '/ideas',
    label: '灵感',
    eyebrow: 'IDEAS',
    icon: 'ideas',
    description: '那些还没成形的好点子，先记下来，再慢慢长成任务。',
    highlights: ['灵感速记时间线', '一键转化为任务', '灵感与项目的关联'],
    ready: true,
  },
]

export const settingsNav: NavItem = {
  name: 'settings',
  path: '/settings',
  label: '设置',
  eyebrow: 'SETTINGS',
  icon: 'settings',
  description: '备份、恢复与检查本机数据，让工作空间可以随时迁移。',
  highlights: ['完整 ZIP 备份与恢复', '数据一致性检查', '界面偏好与存储说明'],
  ready: true,
}

export const allNavItems: NavItem[] = [...workspaceNav, settingsNav]
