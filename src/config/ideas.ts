import type {
  IdeaCategory,
  IdeaQuickFilter,
  IdeaSort,
  IdeaStatus,
  Tone,
} from '@/types'

/** Phase 5 idea configuration. Views never hardcode labels, option values or
 *  validation limits — this mirrors config/tasks.ts, projects.ts and notes.ts. */

/** Six built-in categories. `isDefault: true` protects them from deletion.
 *  Ids are fixed so demo ideas and persisted ideas keep pointing at a stable
 *  category even after a rename. */
export const defaultIdeaCategories: Omit<IdeaCategory, 'createdAt'>[] = [
  { id: 'ic-work', name: '工作想法', isDefault: true },
  { id: 'ic-product', name: '产品创意', isDefault: true },
  { id: 'ic-design', name: '设计灵感', isDefault: true },
  { id: 'ic-study', name: '学习记录', isDefault: true },
  { id: 'ic-life', name: '生活记录', isDefault: true },
  { id: 'ic-other', name: '其他', isDefault: true },
]

export const UNCATEGORIZED_IDEA_LABEL = '未分类'

export const ideaStatusLabels: Record<IdeaStatus, string> = {
  open: '未转化',
  converted: '已转化',
}

/** The five list scopes required by the module. "最近记录" means created
 *  within the last IDEA_RECENT_WINDOW_DAYS, matching the notes widget. */
export const ideaQuickFilterOptions: { value: IdeaQuickFilter; label: string }[] = [
  { value: 'all', label: '全部灵感' },
  { value: 'recent', label: '最近记录' },
  { value: 'favorite', label: '我的收藏' },
  { value: 'converted', label: '已转化任务' },
  { value: 'open', label: '未转化灵感' },
]

export const ideaSortOptions: { value: IdeaSort; label: string }[] = [
  { value: 'updated-desc', label: '最近更新' },
  { value: 'created-desc', label: '最近创建' },
  { value: 'created-asc', label: '最早创建' },
  { value: 'title', label: '按标题' },
]

/** Rotating accents for idea icon tiles (same palette as the dashboard). */
export const ideaTones: Tone[] = ['amber', 'violet', 'sky', 'mint', 'coral', 'brand']

/** Validation limits shared by the form, the model and the store. */
export const IDEA_TITLE_MAX = 80
/** Plain textarea, deliberately modest — no rich text in this phase. */
export const IDEA_CONTENT_MAX = 3000
export const IDEA_EXCERPT_MAX = 110
export const IDEA_TAG_MAX_LENGTH = 20
export const IDEA_TAGS_MAX = 12
export const IDEA_CATEGORY_NAME_MAX = 20
export const IDEA_CATEGORIES_MAX = 30
export const IDEA_RECENT_WINDOW_DAYS = 7

/** The dashboard quick-capture box only collects a sentence. Its title is
 *  derived from the first line so the idea still reads well in the list. */
export const QUICK_IDEA_TITLE_MAX = 24
