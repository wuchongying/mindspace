import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastTone = 'success' | 'error'

interface ToastState {
  id: number
  message: string
  tone: ToastTone
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

/** Global UI state: mobile drawer, the shared task dialog and transient feedback. */
export const useUiStore = defineStore('ui', () => {
  const sidebarOpen = ref(false)
  /** Visibility of the shared task form dialog (phase-1 quick add + phase-2 edit). */
  const quickAddOpen = ref(false)
  /** null = create mode; a task id = edit mode. */
  const editingTaskId = ref<string | null>(null)
  /** Phase 3: when the dialog is opened from a project detail page, new tasks
   *  are created already linked to that project. Null for every global entry. */
  const quickAddProjectId = ref<string | null>(null)
  const toast = ref<ToastState | null>(null)

  function openSidebar() {
    sidebarOpen.value = true
  }

  function closeSidebar() {
    sidebarOpen.value = false
  }

  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value
  }

  function openQuickAdd(projectId: string | null = null) {
    editingTaskId.value = null
    quickAddProjectId.value = projectId
    quickAddOpen.value = true
  }

  function openTaskEdit(id: string) {
    editingTaskId.value = id
    quickAddProjectId.value = null
    quickAddOpen.value = true
  }

  function closeQuickAdd() {
    quickAddOpen.value = false
    editingTaskId.value = null
    quickAddProjectId.value = null
  }

  function notify(message: string, tone: ToastTone = 'success') {
    toast.value = { id: Date.now(), message, tone }
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toast.value = null
    }, tone === 'error' ? 4200 : 2800)
  }

  function dismissToast() {
    if (toastTimer) clearTimeout(toastTimer)
    toast.value = null
  }

  return {
    sidebarOpen,
    quickAddOpen,
    editingTaskId,
    quickAddProjectId,
    toast,
    openSidebar,
    closeSidebar,
    toggleSidebar,
    openQuickAdd,
    openTaskEdit,
    closeQuickAdd,
    notify,
    dismissToast,
  }
})
