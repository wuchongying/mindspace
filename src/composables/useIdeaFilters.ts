import { computed, ref } from 'vue'
import type {
  IdeaCategoryFilter,
  IdeaProjectFilter,
  IdeaQuickFilter,
  IdeaSort,
  IdeaSummary,
  IdeaTagFilter,
} from '@/types'
import { IDEA_RECENT_WINDOW_DAYS } from '@/config/ideas'
import { compareIdeas } from '@/utils/ideaModel'

/** Filter + search + sort state for the ideas page, kept out of the view.
 *  Every condition is AND-combined and the quick scope is one of them, so
 *  "我的收藏" + a keyword always means "favorite items matching that word". */
export function useIdeaFilters(source: () => IdeaSummary[]) {
  const keyword = ref('')
  const quick = ref<IdeaQuickFilter>('all')
  const category = ref<IdeaCategoryFilter>('all')
  const tag = ref<IdeaTagFilter>('all')
  const project = ref<IdeaProjectFilter>('all')
  const sort = ref<IdeaSort>('updated-desc')

  const recentThreshold = () =>
    Date.now() - IDEA_RECENT_WINDOW_DAYS * 24 * 3600_000

  const allTags = computed(() => {
    const set = new Set<string>()
    for (const item of source()) for (const value of item.idea.tags) set.add(value)
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  })

  const categoryCounts = computed(() => {
    const counts: Record<string, number> = { all: source().length, uncategorized: 0 }
    for (const item of source()) {
      const key = item.idea.categoryId ?? 'uncategorized'
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  })

  /** Counts for the five quick tabs, always over the unfiltered dataset. */
  const quickCounts = computed<Record<IdeaQuickFilter, number>>(() => {
    const threshold = recentThreshold()
    const list = source()
    return {
      all: list.length,
      recent: list.filter(
        (item) => new Date(item.idea.createdAt).getTime() >= threshold,
      ).length,
      favorite: list.filter((item) => item.idea.isFavorite).length,
      converted: list.filter((item) => item.idea.status === 'converted').length,
      open: list.filter((item) => item.idea.status === 'open').length,
    }
  })

  const filteredIdeas = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    const threshold = recentThreshold()
    const list = source().filter((item) => {
      const idea = item.idea
      switch (quick.value) {
        case 'recent':
          if (new Date(idea.createdAt).getTime() < threshold) return false
          break
        case 'favorite':
          if (!idea.isFavorite) return false
          break
        case 'converted':
          if (idea.status !== 'converted') return false
          break
        case 'open':
          if (idea.status !== 'open') return false
          break
      }
      if (category.value === 'uncategorized' && idea.categoryId !== null) return false
      if (
        category.value !== 'all' &&
        category.value !== 'uncategorized' &&
        idea.categoryId !== category.value
      ) return false
      if (tag.value !== 'all' && !idea.tags.includes(tag.value)) return false
      if (project.value === 'unlinked' && idea.projectId !== null) return false
      if (
        project.value !== 'all' &&
        project.value !== 'unlinked' &&
        idea.projectId !== project.value
      ) return false
      if (!query) return true
      return (
        idea.title.toLocaleLowerCase().includes(query) ||
        idea.content.toLocaleLowerCase().includes(query) ||
        item.categoryName.toLocaleLowerCase().includes(query) ||
        idea.tags.some((value) => value.toLocaleLowerCase().includes(query))
      )
    })
    return [...list].sort((a, b) => compareIdeas(a.idea, b.idea, sort.value))
  })

  const hasActiveFilters = computed(
    () =>
      keyword.value.trim() !== '' ||
      quick.value !== 'all' ||
      category.value !== 'all' ||
      tag.value !== 'all' ||
      project.value !== 'all' ||
      sort.value !== 'updated-desc',
  )

  function resetFilters() {
    keyword.value = ''
    quick.value = 'all'
    category.value = 'all'
    tag.value = 'all'
    project.value = 'all'
    sort.value = 'updated-desc'
  }

  /** Deep link from a project detail page: /ideas?project=<id>. */
  function applyProjectFromQuery(value: unknown, validIds: Set<string>) {
    if (typeof value !== 'string' || !value) return
    if (value === 'all' || value === 'unlinked' || validIds.has(value)) {
      project.value = value
    }
  }

  return {
    keyword,
    quick,
    category,
    tag,
    project,
    sort,
    allTags,
    categoryCounts,
    quickCounts,
    filteredIdeas,
    hasActiveFilters,
    resetFilters,
    applyProjectFromQuery,
  }
}
