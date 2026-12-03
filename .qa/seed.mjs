import { BASE, STORAGE_KEYS, goto, reload, settle } from './lib.mjs'

const DAY = 86400000
const TZ = 8 * 3600000

export function isoDay(offset = 0) {
  return new Date(Date.now() + offset * DAY + TZ).toISOString().slice(0, 10)
}

export function isoTime(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * DAY).toISOString()
}

export function buildTestData() {
  const now = isoTime(0)
  const recent = isoTime(-1)
  const older = isoTime(-3)

  const tasks = [
    {
      id: 't-today', title: 'QA-今日任务A', description: '仅用于第七阶段验收',
      category: 'work', priority: 'high', status: 'todo', dueDate: isoDay(0),
      projectId: 'p-alpha', createdAt: older, updatedAt: recent,
    },
    {
      id: 't-overdue', title: 'QA-逾期任务B', description: '逾期进行中',
      category: 'study', priority: 'medium', status: 'in-progress', dueDate: isoDay(-1),
      projectId: 'p-alpha', createdAt: older, updatedAt: recent,
    },
    {
      id: 't-done', title: 'QA-已完成任务C', description: '已完成',
      category: 'life', priority: 'low', status: 'completed', dueDate: isoDay(0),
      projectId: null, createdAt: older, updatedAt: now,
    },
  ]

  const projects = [
    {
      id: 'p-alpha', name: 'QA项目甲', description: '有两条关联任务',
      startDate: isoDay(-7), endDate: isoDay(14), status: 'in_progress',
      manualProgress: null, tone: 'brand', createdAt: older, updatedAt: recent,
    },
    {
      id: 'p-beta', name: 'QA项目乙', description: '无关联任务，手动进度',
      startDate: null, endDate: null, status: 'planning',
      manualProgress: 40, tone: 'violet', createdAt: older, updatedAt: older,
    },
  ]

  const noteCategories = [
    { id: 'nc-work', name: '工作记录', isDefault: true, createdAt: older },
    { id: 'nc-tech', name: '技术学习', isDefault: true, createdAt: older },
    { id: 'nc-project', name: '项目资料', isDefault: true, createdAt: older },
    { id: 'nc-idea', name: '灵感想法', isDefault: true, createdAt: older },
    { id: 'nc-life', name: '生活记录', isDefault: true, createdAt: older },
  ]

  const notes = [
    {
      id: 'n-rich', title: 'QA笔记-富文本',
      content: '<h2>QA 富文本标题</h2><p>QA <strong>加粗正文</strong>，用于验证格式恢复。</p>',
      contentFormat: 'rich', categoryId: 'nc-tech', tags: ['qa', '验收'],
      projectId: 'p-alpha', isFavorite: true, isPinned: false,
      createdAt: recent, updatedAt: now,
    },
    {
      id: 'n-plain', title: 'QA笔记-纯文本', content: 'QA 纯文本正文，用于搜索验证。',
      contentFormat: 'plain', categoryId: null, tags: [],
      projectId: null, isFavorite: false, isPinned: false,
      createdAt: older, updatedAt: older,
    },
  ]

  const ideaCategories = [
    { id: 'ic-work', name: '工作想法', isDefault: true, createdAt: older },
    { id: 'ic-product', name: '产品创意', isDefault: true, createdAt: older },
    { id: 'ic-design', name: '设计灵感', isDefault: true, createdAt: older },
    { id: 'ic-study', name: '学习记录', isDefault: true, createdAt: older },
    { id: 'ic-life', name: '生活记录', isDefault: true, createdAt: older },
    { id: 'ic-other', name: '其他', isDefault: true, createdAt: older },
  ]

  const ideas = [
    {
      id: 'i-open', title: 'QA-待转化灵感', content: '把这条灵感转成一条真实任务，原灵感要保留。',
      categoryId: 'ic-work', tags: ['qa'], projectId: 'p-alpha', isFavorite: false,
      status: 'open', convertedTaskId: null, createdAt: recent, updatedAt: recent,
    },
    {
      id: 'i-conv', title: 'QA-已转化灵感', content: '已转化为 QA-已完成任务C。',
      categoryId: null, tags: [], projectId: null, isFavorite: true,
      status: 'converted', convertedTaskId: 't-done', createdAt: older, updatedAt: older,
    },
  ]

  return {
    'mindspace.tasks.v1': { version: 1, tasks },
    'mindspace.projects.v1': { version: 1, projects },
    'mindspace.notes.v1': { version: 1, notes },
    'mindspace.noteCategories.v1': { version: 1, categories: noteCategories },
    'mindspace.ideas.v1': { version: 1, ideas },
    'mindspace.ideaCategories.v1': { version: 1, categories: ideaCategories },
  }
}

/** Writes ONLY into the isolated browser profile. Never touches the user's
 *  normal browser storage. Call before any assertions in each scenario. */
export async function applySeed(page) {
  await goto(page, '/')
  const payload = buildTestData()
  await page.evaluate((pairs) => {
    for (const [key, value] of pairs) window.localStorage.setItem(key, value)
    try {
      for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
        const key = window.sessionStorage.key(i)
        if (key?.startsWith('mindspace.noteDraft.')) window.sessionStorage.removeItem(key)
      }
    } catch { /* drafts are best effort */ }
  }, Object.entries(payload).map(([key, value]) => [key, JSON.stringify(value)]))
  await reload(page)
  return payload
}

/** Removes every MINDSPACE key, leaving the isolated profile blank again. */
export async function clearWorkspaceData(page) {
  await goto(page, '/')
  await page.evaluate((keys) => {
    for (const key of keys) {
      window.localStorage.removeItem(key)
      window.sessionStorage.removeItem(key)
    }
  }, STORAGE_KEYS)
}

export { goto, reload, settle }
