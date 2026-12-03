<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import TasksHeader from '@/components/tasks/TasksHeader.vue'
import TaskFilters from '@/components/tasks/TaskFilters.vue'
import TaskCard from '@/components/tasks/TaskCard.vue'
import TaskEmptyState from '@/components/tasks/TaskEmptyState.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import { useTaskFilters } from '@/composables/useTaskFilters'
import { statusLabels } from '@/config/tasks'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import type { TaskStatus } from '@/types'

const workspace = useWorkspaceStore()
const ui = useUiStore()
const route = useRoute()

const { status, priority, keyword, counts, filteredTasks, hasActiveFilters, resetFilters } =
  useTaskFilters(() => workspace.tasks)

/** Dashboard stat cards deep-link here with an optional status query. Only a
 *  known status is accepted; an absent / unknown query leaves filters alone. */
const statusQueryValues = ['todo', 'in-progress', 'completed']
watch(
  () => route.query.status,
  (value) => {
    if (typeof value === 'string' && statusQueryValues.includes(value)) {
      status.value = value as TaskStatus
    }
  },
  { immediate: true },
)

const deletingId = ref<string | null>(null)
const deletingTask = computed(() =>
  deletingId.value ? workspace.getTaskById(deletingId.value) : undefined,
)

function openCreate() {
  ui.openQuickAdd()
}

function openEdit(id: string) {
  ui.openTaskEdit(id)
}

function onToggle(id: string) {
  const task = workspace.getTaskById(id)
  if (!task) return
  const wasDone = task.status === 'completed'
  if (!workspace.toggleTask(id)) {
    ui.notify('状态更新失败，请重试', 'error')
    return
  }
  ui.notify(wasDone ? '任务已重新打开' : '任务已标记为完成')
}

function onStatusChange(id: string, next: TaskStatus) {
  if (!workspace.setTaskStatus(id, next)) return
  ui.notify(`状态已更新为「${statusLabels[next]}」`)
}

function requestDelete(id: string) {
  deletingId.value = id
}

function cancelDelete() {
  deletingId.value = null
}

function confirmDelete() {
  if (!deletingId.value) return
  const ok = workspace.deleteTask(deletingId.value)
  deletingId.value = null
  ui.notify(ok ? '任务已删除' : '删除失败，任务可能已被移除', ok ? 'success' : 'error')
}
</script>

<template>
  <div class="tasks-page">
    <TasksHeader
      :total="workspace.totalTaskCount"
      :completed="workspace.completedTaskCount"
      :pending="workspace.pendingTaskCount"
      :overdue="workspace.overdueTaskCount"
      @create="openCreate"
    />

    <div v-if="workspace.storageError" class="tasks-notice">
      <AppIcon name="alert" :size="16" />
      <span>{{ workspace.storageError }}</span>
      <button type="button" @click="workspace.dismissStorageError()">知道了</button>
    </div>

    <section class="tasks-panel card" aria-label="任务列表">
      <TaskFilters
        v-model:status="status"
        v-model:priority="priority"
        v-model:keyword="keyword"
        :counts="counts"
        :result-count="filteredTasks.length"
        :total-count="workspace.totalTaskCount"
        :has-active-filters="hasActiveFilters"
        @reset="resetFilters"
      />

      <div v-if="filteredTasks.length" class="tasks-panel__list">
        <TaskCard
          v-for="task in filteredTasks"
          :key="task.id"
          :task="task"
          @toggle="onToggle"
          @edit="openEdit"
          @delete="requestDelete"
          @status-change="onStatusChange"
        />
      </div>

      <TaskEmptyState
        v-else
        :variant="workspace.totalTaskCount === 0 ? 'empty' : 'filtered'"
        :keyword="keyword.trim()"
        @create="openCreate"
        @reset="resetFilters"
      />

      <footer class="tasks-panel__foot">
        <span>共 {{ filteredTasks.length }} 条任务</span>
        <span class="tasks-panel__foot-sep">·</span>
        <span>数据保存在本机浏览器，刷新不会丢失</span>
      </footer>
    </section>

    <ConfirmDialog
      :open="deletingId !== null"
      :task-title="deletingTask?.title ?? ''"
      @cancel="cancelDelete"
      @confirm="confirmDelete"
    />
  </div>
</template>

<style scoped>
.tasks-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.tasks-notice {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--r-md);
  background: var(--coral-soft);
  color: var(--coral-deep);
  font-size: 12px;
  font-weight: 600;
}
.tasks-notice > span {
  flex: 1;
}
.tasks-notice button {
  font-size: 11.5px;
  font-weight: 700;
  text-decoration: underline;
}
.tasks-panel {
  overflow: hidden;
}
.tasks-panel__list {
  display: flex;
  flex-direction: column;
}
.tasks-panel__foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 14px 24px 16px;
  border-top: 1px solid var(--line);
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.tasks-panel__foot-sep {
  color: var(--ink-4);
}

@media (max-width: 620px) {
  .tasks-page {
    gap: 14px;
  }
  .tasks-panel__foot {
    padding: 12px 16px 14px;
  }
}
</style>
