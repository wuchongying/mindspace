<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SectionHeader from '@/components/SectionHeader.vue'
import { priorityLabels, statusLabels } from '@/config/tasks'
import { useWorkspaceStore } from '@/stores/workspace'
import { useUiStore } from '@/stores/ui'
import { dueHint, isOverdue } from '@/utils/date'
import type { Task, TaskStatus } from '@/types'

const workspace = useWorkspaceStore()
const ui = useUiStore()

const statusTagClass: Record<TaskStatus, string> = {
  todo: 'tag--neutral',
  'in-progress': 'tag--progress',
  completed: 'tag--done',
}

function onToggle(task: Task) {
  const wasDone = task.status === 'completed'
  if (!workspace.toggleTask(task.id)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(wasDone ? '任务已重新打开' : '任务已标记为完成')
}
</script>

<template>
  <section id="today-focus" class="panel card" aria-labelledby="today-focus-title">
    <SectionHeader index="01" eyebrow="TODAY'S FOCUS" title="今日重点" title-id="today-focus-title" to="/tasks" />

    <ul v-if="workspace.focusTasks.length" class="task-list">
      <li
        v-for="task in workspace.focusTasks"
        :key="task.id"
        class="task-row"
        :class="{ 'is-done': task.status === 'completed' }"
      >
        <button
          class="task-check"
          type="button"
          :aria-label="task.status === 'completed' ? `将「${task.title}」重新打开` : `将「${task.title}」标记为已完成`"
          :aria-pressed="task.status === 'completed'"
          @click="onToggle(task)"
        >
          <AppIcon v-if="task.status === 'completed'" name="check" :size="13" :stroke-width="2.6" />
        </button>

        <div class="task-row__body">
          <p class="task-row__title">{{ task.title }}</p>
          <div class="task-row__meta">
            <span class="tag" :class="`tag--${task.priority}`">
              <span class="dot"></span>
              {{ priorityLabels[task.priority] }}
            </span>
            <span class="task-row__time" :class="{ 'is-overdue': isOverdue(task.dueDate, task.status) }">
              <AppIcon name="calendar" :size="13" />
              {{ dueHint(task.dueDate, task.status) }}
            </span>
          </div>
        </div>

        <span class="tag task-row__status" :class="statusTagClass[task.status]">
          {{ statusLabels[task.status] }}
        </span>
      </li>
    </ul>

    <div v-else class="focus-empty">
      <span class="icon-tile icon-tile--mint focus-empty__icon">
        <AppIcon name="check" :size="18" />
      </span>
      <p class="focus-empty__title">今天的重点都处理完了</p>
      <p class="focus-empty__desc">暂时没有今日到期或已逾期的未完成任务。</p>
      <RouterLink to="/tasks" class="text-link">前往任务管理 <AppIcon name="arrow-right" :size="13" /></RouterLink>
    </div>

    <div class="panel__foot">
      <span>今日已完成 {{ workspace.todayCompletedCount }} / {{ workspace.todayAllTasks.length }}</span>
      <div
        class="mini-track"
        role="progressbar"
        :aria-valuenow="workspace.taskCompletion"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div :style="{ width: `${workspace.taskCompletion}%` }"></div>
      </div>
      <span class="panel__foot-pct">{{ workspace.taskCompletion }}%</span>
    </div>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  padding: 22px 24px 20px;
  scroll-margin-top: 96px;
}
.task-list {
  margin-top: 6px;
}
.task-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 2px;
  border-bottom: 1px solid var(--line-soft);
}
.task-row:last-child {
  border-bottom: 0;
}
.task-check {
  display: grid;
  place-items: center;
  width: 21px;
  height: 21px;
  flex-shrink: 0;
  border: 2px solid var(--line-strong);
  border-radius: 7px;
  color: #fff;
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease),
    transform 0.2s var(--ease-pop);
}
.task-check:hover {
  border-color: var(--brand);
  transform: scale(1.08);
}
.task-row.is-done .task-check {
  background: var(--mint);
  border-color: var(--mint);
}
.task-row__body {
  flex: 1;
  min-width: 0;
}
.task-row__title {
  font-size: 13.5px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.task-row.is-done .task-row__title {
  color: var(--ink-3);
  text-decoration: line-through;
  text-decoration-color: var(--ink-4);
}
.task-row__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}
.task-row__time {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}
.task-row__time.is-overdue {
  color: var(--coral-deep);
}
.task-row__status {
  flex-shrink: 0;
}
.focus-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 30px 12px 26px;
  text-align: center;
}
.focus-empty__icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  margin-bottom: 4px;
}
.focus-empty__title {
  font-size: 14px;
  font-weight: 700;
}
.focus-empty__desc {
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-3);
}
.panel__foot {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: auto;
  padding-top: 18px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  white-space: nowrap;
}
.mini-track {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
}
.mini-track > div {
  height: 100%;
  border-radius: 999px;
  background: var(--brand);
  transition: width 0.4s var(--ease);
}
.panel__foot-pct {
  font-family: var(--font-latin);
  font-weight: 800;
  color: var(--brand);
}

@media (max-width: 520px) {
  .panel {
    padding: 20px 18px 18px;
  }
  .task-row {
    gap: 11px;
  }
  .task-row__status {
    display: none;
  }
  .task-row__meta {
    gap: 8px;
  }
}
</style>
