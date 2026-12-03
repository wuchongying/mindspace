<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import {
  categoryLabels,
  priorityShortLabels,
  statusOptions,
} from '@/config/tasks'
import { dueHint, formatDateTime, formatShortDate, isOverdue } from '@/utils/date'
import type { Task, TaskStatus } from '@/types'

const props = defineProps<{ task: Task }>()

const emit = defineEmits<{
  toggle: [id: string]
  edit: [id: string]
  delete: [id: string]
  'status-change': [id: string, status: TaskStatus]
}>()

const isDone = computed(() => props.task.status === 'completed')
const overdue = computed(() => isOverdue(props.task.dueDate, props.task.status))
const hasDueDate = computed(() => props.task.dueDate !== null)

const statusPillClass = computed(
  () =>
    ({
      todo: 'tag--neutral',
      'in-progress': 'tag--progress',
      completed: 'tag--done',
    })[props.task.status],
)

function onStatusChange(event: Event) {
  emit('status-change', props.task.id, (event.target as HTMLSelectElement).value as TaskStatus)
}
</script>

<template>
  <article
    class="task-card"
    :class="{ 'is-done': isDone, 'is-overdue': overdue, 'is-active': task.status === 'in-progress' }"
  >
    <button
      class="task-card__check"
      type="button"
      :aria-label="isDone ? `重新打开「${task.title}」` : `完成「${task.title}」`"
      :aria-pressed="isDone"
      @click="emit('toggle', task.id)"
    >
      <AppIcon v-if="isDone" name="check" :size="13" :stroke-width="2.6" />
    </button>

    <div class="task-card__body">
      <div class="task-card__title-line">
        <h3 class="task-card__title">{{ task.title }}</h3>
        <span class="tag" :class="`tag--${task.priority}`">
          <span class="dot"></span>
          {{ priorityShortLabels[task.priority] }}
        </span>
      </div>

      <p v-if="task.description" class="task-card__desc">{{ task.description }}</p>

      <div class="task-card__meta">
        <span class="task-card__cat">{{ categoryLabels[task.category] }}</span>
        <span class="task-card__sep">·</span>
        <span class="task-card__due" :class="{ 'is-overdue': overdue }">
          <AppIcon :name="overdue ? 'alert' : 'calendar'" :size="13" />
          {{ hasDueDate ? formatShortDate(task.dueDate) : '未设截止' }}
          <span v-if="hasDueDate" class="task-card__due-hint">{{ dueHint(task.dueDate, task.status) }}</span>
        </span>
        <span class="task-card__sep">·</span>
        <span class="task-card__created">创建于 {{ formatDateTime(task.createdAt) }}</span>
      </div>
    </div>

    <div class="task-card__side">
      <div class="status-pill tag" :class="statusPillClass">
        <label class="sr-only" :for="`status-${task.id}`">修改「{{ task.title }}」的状态</label>
        <select
          :id="`status-${task.id}`"
          class="status-pill__select"
          :value="task.status"
          @change="onStatusChange"
        >
          <option v-for="option in statusOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
        <AppIcon name="chevron-down" :size="11" class="status-pill__chevron" />
      </div>

      <div class="task-card__actions">
        <button
          class="icon-btn"
          type="button"
          :aria-label="`编辑「${task.title}」`"
          @click="emit('edit', task.id)"
        >
          <AppIcon name="edit" :size="15" />
        </button>
        <button
          class="icon-btn icon-btn--danger"
          type="button"
          :aria-label="`删除「${task.title}」`"
          @click="emit('delete', task.id)"
        >
          <AppIcon name="trash" :size="15" />
        </button>
        <!-- Phase 3 project detail page injects an "unassign" action here.
             The tasks page does not use this slot, so its layout is unchanged. -->
        <slot name="extra" />
      </div>
    </div>
  </article>
</template>

<style scoped>
.task-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 15px;
  padding: 18px 24px 17px;
  border-bottom: 1px solid var(--line-soft);
  transition: background 0.2s var(--ease);
}
.task-card:last-child {
  border-bottom: 0;
}
.task-card:hover {
  background: var(--surface-alt);
}
.task-card.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 20px;
  bottom: 20px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--sky);
}
.task-card.is-overdue::before {
  content: '';
  position: absolute;
  left: 0;
  top: 20px;
  bottom: 20px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--coral);
}
.task-card__check {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  margin-top: 2px;
  border: 2px solid var(--line-strong);
  border-radius: 7px;
  color: #fff;
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease),
    transform 0.2s var(--ease-pop);
}
.task-card__check:hover {
  border-color: var(--brand);
  transform: scale(1.08);
}
.task-card.is-done .task-card__check {
  background: var(--mint);
  border-color: var(--mint);
}
.task-card__body {
  flex: 1;
  min-width: 0;
}
.task-card__title-line {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.task-card__title {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}
.task-card.is-done .task-card__title {
  color: var(--ink-3);
  text-decoration: line-through;
  text-decoration-color: var(--ink-4);
}
.task-card__desc {
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.task-card.is-done .task-card__desc {
  color: var(--ink-4);
}
.task-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.task-card__cat {
  color: var(--ink-2);
}
.task-card__sep {
  color: var(--ink-4);
}
.task-card__due {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
}
.task-card__due.is-overdue {
  color: var(--coral-deep);
}
.task-card__due-hint {
  padding-left: 6px;
  border-left: 1px solid var(--line-strong);
  color: var(--ink-4);
}
.task-card__due.is-overdue .task-card__due-hint {
  color: var(--coral-deep);
  border-left-color: var(--coral-soft);
}
.task-card__side {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  margin-top: 1px;
}
.status-pill {
  position: relative;
  padding-right: 22px;
  gap: 0;
}
.status-pill__select {
  appearance: none;
  height: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  outline: none;
}
.status-pill__select option {
  color: var(--ink);
  background: var(--surface);
}
.status-pill__chevron {
  position: absolute;
  right: 8px;
  pointer-events: none;
}
.task-card__actions {
  display: flex;
  align-items: center;
  gap: 2px;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--ink-3);
  transition: background 0.2s var(--ease), color 0.2s var(--ease);
}
.icon-btn:hover {
  background: var(--brand-soft);
  color: var(--brand);
}
.icon-btn--danger:hover {
  background: var(--coral-soft);
  color: var(--coral-deep);
}

@media (max-width: 720px) {
  .task-card {
    flex-wrap: wrap;
    gap: 12px;
    padding: 16px 16px 15px;
  }
  .task-card__body {
    flex-basis: calc(100% - 40px);
  }
  .task-card__side {
    width: 100%;
    justify-content: space-between;
    padding-left: 34px;
  }
  .task-card__created,
  .task-card__meta .task-card__sep:last-of-type {
    display: none;
  }
}
</style>
