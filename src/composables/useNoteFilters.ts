import { computed, ref } from 'vue'
import type {
  NoteCategoryFilter,
  NoteProjectFilter,
  NoteSort,
  NoteSummary,
  NoteTagFilter,
} from '@/types'
import { compareNotes } from '@/utils/noteModel'

/** Filter + search + sort state for the notes page, kept out of the view.
 *  Every condition is AND-combined, and pinned notes always sort first. */
export function useNoteFilters(source: () => NoteSummary[]) {
  const keyword = ref('')
  const category = ref<NoteCategoryFilter>('all')
  const tag = ref<NoteTagFilter>('all')
  const project = ref<NoteProjectFilter>('all')
  const favoriteOnly = ref(false)
  const sort = ref<NoteSort>('updated-desc')

  /** All distinct tags across notes, for the tag filter dropdown. */
  const allTags = computed(() => {
    const set = new Set<string>()
    for (const item of source()) {
      for (const value of item.note.tags) set.add(value)
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  })

  const categoryCounts = computed(() => {
    const counts: Record<string, number> = { all: source().length, uncategorized: 0 }
    for (const item of source()) {
      const key = item.note.categoryId ?? 'uncategorized'
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  })

  const favoriteCount = computed(() => source().filter((item) => item.note.isFavorite).length)
  const pinnedCount = computed(() => source().filter((item) => item.note.isPinned).length)

  const filteredNotes = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    const list = source().filter((item) => {
      const note = item.note
      if (favoriteOnly.value && !note.isFavorite) return false
      if (category.value === 'uncategorized' && note.categoryId !== null) return false
      if (category.value !== 'all' && category.value !== 'uncategorized' && note.categoryId !== category.value) return false
      if (tag.value !== 'all' && !note.tags.includes(tag.value)) return false
      if (project.value === 'unlinked' && note.projectId !== null) return false
      if (project.value !== 'all' && project.value !== 'unlinked' && note.projectId !== project.value) return false
      if (!query) return true
      return (
        note.title.toLocaleLowerCase().includes(query) ||
        item.plainText.toLocaleLowerCase().includes(query) ||
        item.categoryName.toLocaleLowerCase().includes(query) ||
        note.tags.some((value) => value.toLocaleLowerCase().includes(query))
      )
    })
    return [...list].sort((a, b) => compareNotes(a.note, b.note, sort.value))
  })

  const hasActiveFilters = computed(
    () =>
      keyword.value.trim() !== '' ||
      category.value !== 'all' ||
      tag.value !== 'all' ||
      project.value !== 'all' ||
      favoriteOnly.value ||
      sort.value !== 'updated-desc',
  )

  function resetFilters() {
    keyword.value = ''
    category.value = 'all'
    tag.value = 'all'
    project.value = 'all'
    favoriteOnly.value = false
    sort.value = 'updated-desc'
  }

  return {
    keyword,
    category,
    tag,
    project,
    favoriteOnly,
    sort,
    allTags,
    categoryCounts,
    favoriteCount,
    pinnedCount,
    filteredNotes,
    hasActiveFilters,
    resetFilters,
  }
}
