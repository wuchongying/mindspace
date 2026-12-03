import type { Idea, IdeaCategory, Note, NoteCategory, Project, Task } from '@/types'
import { toDateISO } from '@/utils/date'
import { defaultNoteCategories } from '@/config/notes'
import { defaultIdeaCategories } from '@/config/ideas'

/** Demo content is seeded ONCE per storage key, on the very first visit.
 *  Tasks / projects / notes / ideas and both category sets are real, persisted
 *  records shared by every view. */

function daysFromToday(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return toDateISO(date)
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString()
}

/** Five built-in categories. `createdAt` is generated so hydration is realistic. */
export function createDemoCategories(): NoteCategory[] {
  return defaultNoteCategories.map((category, index) => ({
    ...category,
    createdAt: hoursAgo(720 - index),
  }))
}

/** Six preset inspiration categories, seeded once with stable ids. */
export function createDemoIdeaCategories(): IdeaCategory[] {
  return defaultIdeaCategories.map((category, index) => ({
    ...category,
    createdAt: hoursAgo(720 - index),
  }))
}

/** Demo ideas exercise every module feature: categories, tags, favorites,
 *  project links, searchable bodies and BOTH conversion states. The converted
 *  one points at the real demo task `demo-7`, so the idea ↔ task link is a
 *  genuine reference rather than a made-up activity record. */
export function createDemoIdeas(): Idea[] {
  const items: {
    id: string
    title: string
    content: string
    categoryId: string
    tags: string[]
    projectId: string | null
    isFavorite: boolean
    status: Idea['status']
    convertedTaskId: string | null
    age: number
    touched: number
  }[] = [
    {
      id: 'idea-demo-1',
      title: '把每周复盘做成一封写给自己的信',
      content:
        '每周五下午留 20 分钟，不复盘指标，只写三件事：这周最有能量的一刻、最想躲开的一件事、下周想少做的一件事。\n写成信的语气，会比清单更容易坚持。',
      categoryId: 'ic-work',
      tags: ['复盘', '习惯'],
      projectId: 'p-1',
      isFavorite: true,
      status: 'open',
      convertedTaskId: null,
      age: 3,
      touched: 2,
    },
    {
      id: 'idea-demo-2',
      title: '给灵感一个「冷藏期」',
      content:
        '新点子先放 48 小时再决定做不做。冷藏期里只允许补充描述，不允许动手。\n这样能过滤掉一半只是一时兴奋的念头。',
      categoryId: 'ic-product',
      tags: ['产品', '方法论'],
      projectId: 'p-1',
      isFavorite: false,
      status: 'open',
      convertedTaskId: null,
      age: 11,
      touched: 9,
    },
    {
      id: 'idea-demo-3',
      title: '首页留白多一点，信息会自己呼吸',
      content:
        '卡片之间不要塞满次级信息。把「最近更新」「关联项目」这类元信息压到脚注，标题和摘要才有空间。\n留白不是空，是给重要内容让路。',
      categoryId: 'ic-design',
      tags: ['视觉', '留白'],
      projectId: null,
      isFavorite: true,
      status: 'open',
      convertedTaskId: null,
      age: 27,
      touched: 20,
    },
    {
      id: 'idea-demo-4',
      title: '用「教别人」检验自己是否真的懂了',
      content:
        '每读完一章，试着用五句话讲给完全没接触过的人听。讲不清的地方就是下一轮要补的洞。',
      categoryId: 'ic-study',
      tags: ['学习方法', '阅读'],
      projectId: 'p-2',
      isFavorite: false,
      status: 'open',
      convertedTaskId: null,
      age: 52,
      touched: 48,
    },
    {
      id: 'idea-demo-5',
      title: '周末不排日程，只列三个可选方向',
      content:
        '把「几点做什么」换成「想往哪个方向走」：出门走走、读点闲书、把家收拾一角。有方向但不设闹钟。',
      categoryId: 'ic-life',
      tags: ['生活'],
      projectId: null,
      isFavorite: false,
      status: 'open',
      convertedTaskId: null,
      age: 96,
      touched: 90,
    },
    {
      id: 'idea-demo-6',
      title: '把会议纪要归档成可检索的清单',
      content:
        '每次开完会，把结论、待办、负责人拆成三栏存进知识库，标题带上项目名和日期。\n以后找决策不用再翻聊天记录。',
      categoryId: 'ic-work',
      tags: ['会议', '归档'],
      projectId: 'p-1',
      isFavorite: false,
      status: 'converted',
      // Real task from createDemoTasks(), so the relation is genuine.
      convertedTaskId: 'demo-7',
      age: 140,
      touched: 60,
    },
  ]

  return items.map(({ age, touched, ...idea }) => ({
    ...idea,
    createdAt: hoursAgo(age),
    updatedAt: hoursAgo(touched),
  }))
}

/** Demo notes exercise every feature: categories, multiple tags, favorites,
 *  pinning, project links and the lightweight markup reader. Fixed ids keep
 *  the payload deterministic. `projectId` points at the demo project ids so
 *  the notes ↔ projects linkage is real from the first visit. */
export function createDemoNotes(): Note[] {
  const items = [
    {
      id: 'note-1',
      title: '关于「慢设计」的一些笔记',
      content:
        '## 核心观点\n好的界面不需要解释自己，留白就是最直接的说明。\n\n> 少即是多，但「少」不是「空」，而是每一处都有理由。\n\n- 先做减法，再考虑增加\n- 信息层级靠 **间距与字重** 建立，而不是边框\n- 让最重要的内容先被看到\n\n下次可以延伸：把这套原则整理成一页 `design-checklist`。',
      categoryId: 'nc-work',
      tags: ['设计思考', '产品'],
      projectId: 'p-1',
      isFavorite: true,
      isPinned: true,
      age: 9,
    },
    {
      id: 'note-2',
      title: 'Vue 3 组合式 API 备忘',
      content:
        '## 三条备忘\n1. `setup` 语法糖里不需要手动 return\n2. 组合式函数用 `use` 前缀，逻辑复用更清晰\n3. 类型推导优先用 `ref` / `computed`，少用断言\n\n代码块示例：\n```\nconst count = ref(0)\nconst doubled = computed(() => count.value * 2)\n```\n\n**注意**：深层对象用 `reactive` 时，解构会丢失响应性。',
      categoryId: 'nc-tech',
      tags: ['Vue', 'TypeScript', '前端'],
      projectId: 'p-2',
      isFavorite: false,
      isPinned: false,
      age: 30,
    },
    {
      id: 'note-3',
      title: '周会纪要：产品节奏与取舍',
      content:
        '这周决定先做减法，把两个低优先级需求移到下个月。\n\n- 本阶段只交付笔记模块\n- 项目进度口径保持不变\n- 下周再评估灵感模块\n\n> 结论：宁可少而完整，不要多而半成品。',
      categoryId: 'nc-work',
      tags: ['会议记录'],
      projectId: 'p-1',
      isFavorite: false,
      isPinned: false,
      age: 52,
    },
    {
      id: 'note-4',
      title: '产品灵感的三个来源',
      content:
        '随手记下还没成形的念头：\n\n- 日常里反复出现的小麻烦\n- 别人抱怨「为什么还要手动做」的瞬间\n- 把两个已有功能换个方式拼起来\n\n**别急着评判**，先攒够十条再回头筛。',
      categoryId: 'nc-idea',
      tags: ['灵感', '方法论'],
      projectId: null,
      isFavorite: true,
      isPinned: false,
      age: 78,
    },
    {
      id: 'note-5',
      title: '个人知识库重构计划',
      content:
        '## 目标\n把散落在各处的资料按「主题 + 项目」重新组织。\n\n- 统一分类与标签规范\n- 每篇笔记最多 12 个标签\n- 与项目关联的笔记要能一键跳转\n\n> 先从最近三个月更新过的笔记开始整理。',
      categoryId: 'nc-project',
      tags: ['知识管理', '规划'],
      projectId: 'p-2',
      isFavorite: false,
      isPinned: false,
      age: 120,
    },
  ]

  return items.map(({ age, ...note }) => {
    const createdAt = hoursAgo(age)
    // Demo notes deliberately stay in the legacy plain format so the old
    // reader and the "edit an old note" compatibility path are always covered.
    return { ...note, contentFormat: 'plain' as const, createdAt, updatedAt: createdAt }
  })
}

/** Fixed ids so demo tasks can point at them. The third project intentionally
 *  has no linked tasks — it demonstrates the manualProgress fallback. */
export function createDemoProjects(): Project[] {
  const specs: {
    id: string
    name: string
    description: string
    startDate: string
    endDate: string
    status: Project['status']
    manualProgress: number | null
    tone: Project['tone']
    age: number
    touched: number
  }[] = [
    {
      id: 'p-1',
      name: 'MINDSPACE 个人工作中枢',
      description: '搭建一个轻量化、可持续使用的数字工作空间',
      startDate: daysFromToday(-24),
      endDate: daysFromToday(36),
      status: 'in_progress',
      manualProgress: 30,
      tone: 'brand',
      age: 240,
      touched: 8,
    },
    {
      id: 'p-2',
      name: '个人知识库重构',
      description: '重新梳理笔记分类、标签与检索方式',
      startDate: daysFromToday(-12),
      endDate: daysFromToday(28),
      status: 'in_progress',
      manualProgress: 20,
      tone: 'mint',
      age: 168,
      touched: 26,
    },
    {
      id: 'p-3',
      name: '年度阅读计划',
      description: '每月两本书，并沉淀可复用的读书笔记',
      startDate: daysFromToday(-40),
      endDate: daysFromToday(320),
      status: 'planning',
      manualProgress: 45,
      tone: 'amber',
      age: 96,
      touched: 52,
    },
  ]

  return specs.map(({ age, touched, ...project }) => ({
    ...project,
    createdAt: hoursAgo(age),
    updatedAt: hoursAgo(touched),
  }))
}

/** Only called once, on the very first visit (no localStorage key at all).
 *  Deadlines are generated relative to today so the dashboard always looks alive.
 *  `projectId` seeds a few real task↔project links so progress is derived, not faked. */
export function createDemoTasks(): Task[] {
  const today = daysFromToday(0)
  const items = [
    {
      id: 'demo-1',
      title: '整理 Q4 产品路线图初稿',
      description: '把三条主线收敛成一页文档，标出需要评审确认的部分。',
      category: 'work' as const,
      priority: 'high' as const,
      status: 'in-progress' as const,
      dueDate: today,
      projectId: 'p-1' as const,
      age: 26,
    },
    {
      id: 'demo-2',
      title: '完成首页视觉走查与标注',
      description: '核对间距、圆角与状态色，整理成一份可执行的修改清单。',
      category: 'work' as const,
      priority: 'high' as const,
      status: 'todo' as const,
      dueDate: today,
      projectId: 'p-1' as const,
      age: 20,
    },
    {
      id: 'demo-3',
      title: '回复设计评审的反馈意见',
      description: '重点回应信息层级与移动端断点两个问题。',
      category: 'work' as const,
      priority: 'medium' as const,
      status: 'todo' as const,
      dueDate: today,
      projectId: null,
      age: 8,
    },
    {
      id: 'demo-4',
      title: '晨间复盘与今日计划',
      description: '',
      category: 'life' as const,
      priority: 'low' as const,
      status: 'completed' as const,
      dueDate: today,
      projectId: 'p-1' as const,
      age: 7,
    },
    {
      id: 'demo-5',
      title: '阅读《设计心理学》第三章',
      description: '记下三条能用到产品里的原则。',
      category: 'study' as const,
      priority: 'low' as const,
      status: 'todo' as const,
      dueDate: daysFromToday(1),
      projectId: 'p-2' as const,
      age: 30,
    },
    {
      id: 'demo-6',
      title: '预约周末的体检',
      description: '',
      category: 'life' as const,
      priority: 'medium' as const,
      status: 'todo' as const,
      dueDate: daysFromToday(3),
      projectId: null,
      age: 52,
    },
    {
      id: 'demo-7',
      title: '归档上周会议纪要',
      description: '已同步到知识库。',
      category: 'work' as const,
      priority: 'low' as const,
      status: 'completed' as const,
      dueDate: daysFromToday(-2),
      projectId: null,
      age: 48,
    },
    {
      id: 'demo-8',
      title: '整理个人知识库标签',
      description: '这项已经逾期，需要重新安排时间。',
      category: 'study' as const,
      priority: 'medium' as const,
      status: 'in-progress' as const,
      dueDate: daysFromToday(-1),
      projectId: 'p-2' as const,
      age: 72,
    },
  ]

  return items.map(({ age, ...task }) => {
    const createdAt = hoursAgo(age)
    return { ...task, createdAt, updatedAt: createdAt }
  })
}
