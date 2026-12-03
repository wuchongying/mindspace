<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import TaskCard from '@/components/tasks/TaskCard.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import ProjectFormDialog from '@/components/projects/ProjectFormDialog.vue'
import LinkTaskDialog from '@/components/projects/LinkTaskDialog.vue'
import { projectStatusLabels, projectStatusTagClass } from '@/config/projects'
import { statusLabels } from '@/config/tasks'
import { formatDateTime, formatShortDate } from '@/utils/date'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import type { TaskStatus } from '@/types'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const ui = useUiStore()

const projectId = computed(() => String(route.params.id ?? ''))
const summary = computed(() => workspace.getProjectSummary(projectId.value))
const linkedTasks = computed(() => workspace.getProjectTasks(projectId.value))
/** Lightweight cross-module entry: the ideas page reads ?project=<id>. */
const relatedIdeaCount = computed(() => workspace.getIdeasByProject(projectId.value).length)

const formOpen = ref(false)
const linkOpen = ref(false)
const deletingProject = ref(false)
const deletingTaskId = ref<string | null>(null)

const deletingTask = computed(() =>
  deletingTaskId.value ? workspace.getTaskById(deletingTaskId.value) : undefined,
)

const confirmOpen = computed(() => deletingProject.value || deletingTaskId.value !== null)
const confirmTitle = computed(() =>
  deletingProject.value ? '删除这个项目？' : '删除这条任务？',
)
const confirmDescription = computed(() => {
  if (deletingProject.value) {
    const parts: string[] = []
    const count = summary.value?.taskCount ?? 0
    const noteCount = workspace.notes.filter((note) => note.projectId === projectId.value).length
    const ideaCount = workspace.getIdeasByProject(projectId.value).length
    if (count) parts.push(`${count} 项任务`)
    if (noteCount) parts.push(`${noteCount} 篇笔记`)
    if (ideaCount) parts.push(`${ideaCount} 条灵感`)
    const retain = parts.length
      ? `关联的${parts.join('、')}不会被删除，只会解除与项目的关联。`
      : '该项目暂无关联的任务、笔记或灵感。'
    return `「${summary.value?.project.name ?? ''}」将被删除。${retain}删除后无法恢复。`
  }
  return `「${deletingTask.value?.title ?? ''}」将被永久移除，删除后无法恢复。`
})
const confirmLabel = computed(() => (deletingProject.value ? '确认删除项目' : '确认删除'))

function openEdit() {
  formOpen.value = true
}

function requestDeleteProject() {
  deletingProject.value = true
}

function requestDeleteTask(id: string) {
  deletingTaskId.value = id
}

function cancelConfirm() {
  deletingProject.value = false
  deletingTaskId.value = null
}

function confirmAction() {
  if (deletingProject.value) {
    const ok = workspace.deleteProject(projectId.value)
    cancelConfirm()
    ui.notify(ok ? '项目已删除，关联任务、笔记与灵感已保留' : '删除失败，项目可能已被移除', ok ? 'success' : 'error')
    if (ok) router.push('/projects')
    return
  }
  if (deletingTaskId.value) {
    const ok = workspace.deleteTask(deletingTaskId.value)
    cancelConfirm()
    ui.notify(ok ? '任务已删除' : '删除失败，任务可能已被移除', ok ? 'success' : 'error')
  }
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

function onEditTask(id: string) {
  ui.openTaskEdit(id)
}

function onUnassign(id: string) {
  if (!workspace.unassignTask(id)) {
    ui.notify('解除关联失败，请重试', 'error')
    return
  }
  ui.notify('已解除与项目的关联，任务已保留')
}
</script>

<template>
  <div v-if="summary" class="detail">
    <RouterLink to="/projects" class="detail__back">
      <AppIcon name="chevron-left" :size="15" />
      返回项目列表
    </RouterLink>

    <!-- 1. Basic info -->
    <section class="detail-hero card" :style="{ '--tone': `var(--${summary.project.tone})` }">
      <div class="detail-hero__top">
        <div class="detail-hero__text">
          <div class="detail-hero__eyebrow">
            <span class="rule-accent"></span>
            <span class="eyebrow">PROJECT DETAIL / {{ projectStatusLabels[summary.project.status] }}</span>
          </div>
          <h1 class="detail-hero__title">{{ summary.project.name }}</h1>
          <p class="detail-hero__desc">{{ summary.project.description || '暂无项目描述' }}</p>
          <div class="detail-hero__tags">
            <span class="tag" :class="projectStatusTagClass[summary.project.status]">
              <span class="dot"></span>
              {{ projectStatusLabels[summary.project.status] }}
            </span>
            <span class="detail-hero__date">
              <AppIcon name="calendar" :size="14" />
              {{ summary.project.startDate ? formatShortDate(summary.project.startDate) : '未设置开始' }}
              <span class="detail-hero__date-sep">→</span>
              {{ summary.project.endDate ? formatShortDate(summary.project.endDate) : '未设置结束' }}
            </span>
          </div>
          <p class="detail-hero__time">
            创建于 {{ formatDateTime(summary.project.createdAt) }} · 更新于 {{ formatDateTime(summary.project.updatedAt) }}
          </p>
        </div>

        <div class="detail-hero__progress">
          <span class="eyebrow">PROJECT PROGRESS</span>
          <div class="detail-hero__pct">{{ summary.progress }}<small>%</small></div>
          <div class="detail-hero__track">
            <div :style="{ width: `${summary.progress}%` }"></div>
          </div>
          <p class="detail-hero__source">
            {{ summary.usesManualProgress ? '无关联任务 · 使用手动进度' : `按 ${summary.taskCount} 项关联任务计算` }}
          </p>
        </div>
      </div>

      <div class="detail-hero__actions">
        <button class="btn btn--quiet" type="button" @click="openEdit">
          <AppIcon name="edit" :size="15" />
          编辑项目信息
        </button>
        <RouterLink :to="`/ideas?project=${projectId}`" class="btn btn--quiet">
          <AppIcon name="ideas" :size="15" />
          关联灵感 {{ relatedIdeaCount }}
        </RouterLink>
        <button class="btn btn--quiet detail-hero__delete" type="button" @click="requestDeleteProject">
          <AppIcon name="trash" :size="15" />
          删除项目
        </button>
      </div>
    </section>

    <!-- 2. Live task statistics -->
    <section class="detail-stats card" aria-label="项目任务统计">
      <div class="detail-stats__cell">
        <span class="detail-stats__label">关联任务总数</span>
        <strong class="detail-stats__value">{{ summary.taskCount }}</strong>
      </div>
      <div class="detail-stats__cell">
        <span class="detail-stats__label">已完成任务</span>
        <strong class="detail-stats__value detail-stats__value--mint">{{ summary.completedTaskCount }}</strong>
      </div>
      <div class="detail-stats__cell">
        <span class="detail-stats__label">进行中任务</span>
        <strong class="detail-stats__value detail-stats__value--sky">{{ summary.inProgressTaskCount }}</strong>
      </div>
      <div class="detail-stats__cell">
        <span class="detail-stats__label">待开始任务</span>
        <strong class="detail-stats__value">{{ summary.todoTaskCount }}</strong>
      </div>
      <div class="detail-stats__cell detail-stats__cell--last">
        <span class="detail-stats__label">项目完成百分比</span>
        <strong class="detail-stats__value detail-stats__value--brand">{{ summary.progress }}<small>%</small></strong>
      </div>
    </section>

    <!-- 3. Linked tasks -->
    <section class="detail-tasks card" aria-label="项目任务列表">
      <header class="detail-tasks__head">
        <div>
          <div class="eyebrow">LINKED TASKS</div>
          <h2 class="detail-tasks__title">项目任务 <span>{{ linkedTasks.length }}</span></h2>
        </div>
        <div class="detail-tasks__actions">
          <button class="btn btn--quiet" type="button" @click="linkOpen = true">
            <AppIcon name="link" :size="15" />
            关联已有任务
          </button>
          <button class="btn btn--primary" type="button" @click="ui.openQuickAdd(projectId)">
            <AppIcon name="plus" :size="15" />
            新建任务
          </button>
        </div>
      </header>

      <div v-if="linkedTasks.length" class="detail-tasks__list">
        <TaskCard
          v-for="task in linkedTasks"
          :key="task.id"
          :task="task"
          @toggle="onToggle"
          @edit="onEditTask"
          @delete="requestDeleteTask"
          @status-change="onStatusChange"
        >
          <template #extra>
            <button
              class="unlink-btn"
              type="button"
              :aria-label="`解除「${task.title}」与项目的关联`"
              title="解除关联（任务会保留）"
              @click="onUnassign(task.id)"
            >
              <AppIcon name="unlink" :size="15" />
            </button>
          </template>
        </TaskCard>
      </div>

      <div v-else class="detail-tasks__empty">
        <span class="icon-tile icon-tile--brand"><AppIcon name="tasks" :size="21" /></span>
        <h3>还没有关联任务</h3>
        <p>新建一条任务，或把任务管理里已有的任务关联进来，进度就会自动计算。</p>
        <div class="detail-tasks__empty-actions">
          <button class="btn btn--primary" type="button" @click="ui.openQuickAdd(projectId)">
            <AppIcon name="plus" :size="15" />
            新建任务
          </button>
          <button class="btn btn--quiet" type="button" @click="linkOpen = true">
            <AppIcon name="link" :size="15" />
            关联已有任务
          </button>
        </div>
      </div>

      <footer class="detail-tasks__foot">
        <span>共 {{ linkedTasks.length }} 项关联任务</span>
        <span class="detail-tasks__foot-sep">·</span>
        <span>解除关联只清空归属，任务不会被删除</span>
      </footer>
    </section>

    <ProjectFormDialog
      :open="formOpen"
      :project-id="projectId"
      :has-linked-tasks="summary.taskCount > 0"
      @close="formOpen = false"
    />
    <LinkTaskDialog
      :open="linkOpen"
      :project-id="projectId"
      :project-name="summary.project.name"
      @close="linkOpen = false"
    />
    <ConfirmDialog
      :open="confirmOpen"
      :task-title="deletingTask?.title ?? ''"
      :title="confirmTitle"
      :description="confirmDescription"
      :confirm-label="confirmLabel"
      @cancel="cancelConfirm"
      @confirm="confirmAction"
    />
  </div>

  <!-- Unknown / removed project id -->
  <div v-else class="detail-missing card">
    <span class="icon-tile icon-tile--coral"><AppIcon name="alert" :size="22" /></span>
    <h1>项目不存在</h1>
    <p>这个项目可能已被删除，或链接已失效。</p>
    <RouterLink to="/projects" class="btn btn--primary">
      <AppIcon name="chevron-left" :size="15" />
      返回项目列表
    </RouterLink>
  </div>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.detail__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  transition: color 0.2s var(--ease), gap 0.2s var(--ease);
}
.detail__back:hover {
  color: var(--brand);
  gap: 9px;
}

/* Hero */
.detail-hero {
  padding: 30px 34px 22px;
}
.detail-hero__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 32px;
}
.detail-hero__text {
  min-width: 0;
  flex: 1;
}
.detail-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.detail-hero__title {
  margin-top: 16px;
  font-size: clamp(26px, 2.6vw, 34px);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
}
.detail-hero__desc {
  margin-top: 12px;
  max-width: 560px;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--ink-2);
}
.detail-hero__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
}
.detail-hero__date {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}
.detail-hero__date-sep {
  color: var(--ink-4);
  margin: 0 2px;
}
.detail-hero__time {
  margin-top: 14px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.detail-hero__progress {
  width: 190px;
  flex-shrink: 0;
  padding: 18px 18px 16px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.detail-hero__pct {
  margin-top: 8px;
  font-family: var(--font-latin);
  font-size: 40px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.05em;
  font-variant-numeric: tabular-nums;
  color: var(--tone, var(--brand));
}
.detail-hero__pct small {
  margin-left: 3px;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink-4);
}
.detail-hero__track {
  height: 8px;
  margin-top: 12px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
}
.detail-hero__track > div {
  height: 100%;
  border-radius: 999px;
  background: var(--tone, var(--brand));
  transition: width 0.5s var(--ease);
}
.detail-hero__source {
  margin-top: 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.detail-hero__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.detail-hero__delete {
  color: var(--coral-deep);
}
.detail-hero__delete:hover {
  border-color: var(--coral-soft);
  color: var(--coral-deep);
  background: var(--coral-soft);
}

/* Stats */
.detail-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  padding: 20px 24px;
}
.detail-stats__cell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 18px;
  margin-right: 18px;
  border-right: 1px solid var(--line);
}
.detail-stats__cell--last {
  border-right: 0;
  margin-right: 0;
  padding-right: 0;
}
.detail-stats__label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  white-space: nowrap;
}
.detail-stats__value {
  font-family: var(--font-latin);
  font-size: 28px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.detail-stats__value small {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink-4);
}
.detail-stats__value--mint {
  color: var(--mint-deep);
}
.detail-stats__value--sky {
  color: var(--sky-deep);
}
.detail-stats__value--brand {
  color: var(--brand);
}

/* Task list */
.detail-tasks {
  overflow: hidden;
}
.detail-tasks__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding: 22px 24px 20px;
  border-bottom: 1px solid var(--line);
}
.detail-tasks__title {
  margin-top: 8px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.015em;
}
.detail-tasks__title span {
  margin-left: 6px;
  font-family: var(--font-latin);
  font-size: 13px;
  font-weight: 800;
  color: var(--brand);
}
.detail-tasks__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.detail-tasks__list {
  display: flex;
  flex-direction: column;
}
.unlink-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--ink-3);
  transition: background 0.2s var(--ease), color 0.2s var(--ease);
}
.unlink-btn:hover {
  background: var(--amber-soft);
  color: var(--amber-deep);
}
.detail-tasks__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 46px 20px 48px;
  text-align: center;
}
.detail-tasks__empty .icon-tile {
  width: 50px;
  height: 50px;
  border-radius: 16px;
  margin-bottom: 4px;
}
.detail-tasks__empty h3 {
  font-size: 15px;
  font-weight: 800;
}
.detail-tasks__empty p {
  max-width: 380px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-3);
}
.detail-tasks__empty-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 12px;
}
.detail-tasks__foot {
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
.detail-tasks__foot-sep {
  color: var(--ink-4);
}

/* Missing state */
.detail-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 620px;
  margin: 40px auto;
  padding: 48px 28px;
  text-align: center;
}
.detail-missing .icon-tile {
  width: 52px;
  height: 52px;
  border-radius: 17px;
  margin-bottom: 4px;
}
.detail-missing h1 {
  font-size: 22px;
  font-weight: 800;
}
.detail-missing p {
  font-size: 13px;
  color: var(--ink-3);
}
.detail-missing .btn {
  margin-top: 14px;
}

@media (max-width: 900px) {
  .detail-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px 0;
  }
  .detail-stats__cell:nth-child(3) {
    border-right: 0;
    margin-right: 0;
    padding-right: 0;
  }
}
@media (max-width: 720px) {
  .detail {
    gap: 14px;
  }
  .detail-hero {
    padding: 24px 20px 20px;
  }
  .detail-hero__top {
    flex-direction: column;
    gap: 20px;
  }
  .detail-hero__progress {
    width: 100%;
  }
  .detail-stats {
    padding: 18px 18px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 0;
  }
  .detail-stats__cell:nth-child(3) {
    border-right: 1px solid var(--line);
    margin-right: 14px;
    padding-right: 14px;
  }
  .detail-stats__cell:nth-child(2n) {
    border-right: 0;
    margin-right: 0;
    padding-right: 0;
  }
  .detail-stats__cell {
    margin-right: 14px;
    padding-right: 14px;
  }
  .detail-stats__value {
    font-size: 24px;
  }
  /* The fifth metric spans the row as a compact label/value summary instead
     of leaving an unbalanced half-empty cell. */
  .detail-stats__cell--last {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    padding-top: 14px;
    border-top: 1px solid var(--line);
    border-right: 0;
    margin-right: 0;
    padding-right: 0;
  }
  .detail-tasks__head {
    padding: 18px 16px 16px;
  }
  .detail-tasks__foot {
    padding: 12px 16px 14px;
  }
}
</style>
