<script setup lang="ts">
import TaskFormDialog from '@/components/tasks/TaskFormDialog.vue'
import { useUiStore } from '@/stores/ui'

/** Phase-1 entry points (top bar, welcome card, sidebar, placeholders) all call
 *  `ui.openQuickAdd()`. The form itself is now the shared task dialog so that a
 *  quick add and an edit on /tasks write exactly the same data shape. */
const ui = useUiStore()
</script>

<template>
  <TaskFormDialog
    :open="ui.quickAddOpen"
    :task-id="ui.editingTaskId"
    :project-id="ui.quickAddProjectId"
    @close="ui.closeQuickAdd()"
  />
</template>
