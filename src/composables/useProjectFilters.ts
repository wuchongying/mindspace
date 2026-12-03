import { computed, ref } from 'vue'
import type {
  ProjectProgressFilter,
  ProjectSort,
  ProjectStatusFilter,
  ProjectSummary,
} from '@/types'
import { compareProjects } from '@/utils/projectModel'

/** Filter + search + sort state for the projects page, kept out of the view. */
export function useProjectFilters(source: () => ProjectSummary[]) {
  const keyword = ref('')
  const status = ref<ProjectStatusFilter>('all')
  const progress = ref<ProjectProgressFilter>('all')
  const sort = ref<ProjectSort>('updated-desc')

  const counts = computed(() => {
    const list = source()
    return {
      all: list.length,
      planning: list.filter((item) => item.project.status === 'planning').length,
      in_progress: list.filter((item) => item.project.status === 'in_progress').length,
      completed: list.filter((item) => item.project.status === 'completed').length,
      paused: list.filter((item) => item.project.status === 'paused').length,
    } as Record<ProjectStatusFilter, number>
  })

  function matchesProgress(value: number): boolean {
    switch (progress.value) {
      case 'not-started':
        return value === 0
      case 'in-progress':
        return value > 0 && value < 100
      case 'done':
        return value === 100
      default:
        return true
    }
  }

  const filteredProjects = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    const list = source().filter((item) => {
      if (status.value !== 'all' && item.project.status !== status.value) return false
      if (!matchesProgress(item.progress)) return false
      if (!query) return true
      return (
        item.project.name.toLocaleLowerCase().includes(query) ||
        item.project.description.toLocaleLowerCase().includes(query)
      )
    })
    return [...list].sort((a, b) => compareProjects(a.project, b.project, sort.value))
  })

  const hasActiveFilters = computed(
    () =>
      status.value !== 'all' ||
      progress.value !== 'all' ||
      keyword.value.trim() !== '' ||
      sort.value !== 'updated-desc',
  )

  function resetFilters() {
    keyword.value = ''
    status.value = 'all'
    progress.value = 'all'
    sort.value = 'updated-desc'
  }

  return {
    keyword,
    status,
    progress,
    sort,
    counts,
    filteredProjects,
    hasActiveFilters,
    resetFilters,
  }
}
