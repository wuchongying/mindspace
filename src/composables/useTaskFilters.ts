import { computed, ref } from 'vue'
import type { PriorityFilter, StatusFilter, Task } from '@/types'
import { compareTasks } from '@/utils/taskModel'

/** Filter + search state for the tasks page, kept out of the view component. */
export function useTaskFilters(source: () => Task[]) {
  const status = ref<StatusFilter>('all')
  const priority = ref<PriorityFilter>('all')
  const keyword = ref('')

  const counts = computed(() => {
    const list = source()
    return {
      all: list.length,
      todo: list.filter((task) => task.status === 'todo').length,
      'in-progress': list.filter((task) => task.status === 'in-progress').length,
      completed: list.filter((task) => task.status === 'completed').length,
    }
  })

  const filteredTasks = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    const list = source().filter((task) => {
      if (status.value !== 'all' && task.status !== status.value) return false
      if (priority.value !== 'all' && task.priority !== priority.value) return false
      if (!query) return true
      return (
        task.title.toLocaleLowerCase().includes(query) ||
        task.description.toLocaleLowerCase().includes(query)
      )
    })
    return list.sort(compareTasks)
  })

  const hasActiveFilters = computed(
    () => status.value !== 'all' || priority.value !== 'all' || keyword.value.trim() !== '',
  )

  function resetFilters() {
    status.value = 'all'
    priority.value = 'all'
    keyword.value = ''
  }

  return {
    status,
    priority,
    keyword,
    counts,
    filteredTasks,
    hasActiveFilters,
    resetFilters,
  }
}
