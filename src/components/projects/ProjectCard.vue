<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { projectStatusLabels, projectStatusTagClass } from '@/config/projects'
import { formatDateTime, formatShortDate } from '@/utils/date'
import type { ProjectSummary } from '@/types'

const props = defineProps<{ summary: ProjectSummary }>()

const emit = defineEmits<{
  edit: [id: string]
  delete: [id: string]
}>()

const project = computed(() => props.summary.project)
const startDate = computed(() =>
  project.value.startDate ? formatShortDate(project.value.startDate) : '未设置',
)
const endDate = computed(() =>
  project.value.endDate ? formatShortDate(project.value.endDate) : '未设置',
)
</script>

<template>
  <article
    class="project-card card"
    :style="{ '--tone': `var(--${project.tone})` }"
  >
    <div class="project-card__head">
      <span class="icon-tile" :class="`icon-tile--${project.tone}`">
        <AppIcon name="layers" :size="18" />
      </span>
      <div class="project-card__title-wrap">
        <RouterLink :to="`/projects/${project.id}`" class="project-card__title">
          {{ project.name }}
        </RouterLink>
        <p class="project-card__desc">{{ project.description || '暂无项目描述' }}</p>
      </div>
      <span class="tag" :class="projectStatusTagClass[project.status]">
        <span class="dot"></span>
        {{ projectStatusLabels[project.status] }}
      </span>
    </div>

    <div class="project-card__progress">
      <div class="project-card__progress-top">
        <span class="project-card__progress-label">
          完成进度
          <small>{{ summary.usesManualProgress ? '手动设定' : '按任务计算' }}</small>
        </span>
        <span class="project-card__pct">{{ summary.progress }}<small>%</small></span>
      </div>
      <div
        class="track"
        role="progressbar"
        :aria-valuenow="summary.progress"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`${project.name} 完成进度`"
      >
        <div class="track__fill" :style="{ width: `${summary.progress}%` }"></div>
      </div>
      <p class="project-card__task-count">
        <AppIcon name="tasks" :size="13" />
        <template v-if="summary.taskCount">
          已完成 {{ summary.completedTaskCount }} / {{ summary.taskCount }} 项关联任务
        </template>
        <template v-else>暂无关联任务</template>
      </p>
    </div>

    <div class="project-card__dates">
      <span><AppIcon name="calendar" :size="13" /> 开始 {{ startDate }}</span>
      <span class="project-card__dates-sep">→</span>
      <span>结束 {{ endDate }}</span>
    </div>

    <footer class="project-card__foot">
      <span class="project-card__updated">更新于 {{ formatDateTime(project.updatedAt) }}</span>
      <div class="project-card__actions">
        <RouterLink :to="`/projects/${project.id}`" class="btn btn--quiet btn--sm">
          查看详情
          <AppIcon name="arrow-up-right" :size="13" />
        </RouterLink>
        <button
          class="icon-btn"
          type="button"
          :aria-label="`编辑「${project.name}」`"
          @click="emit('edit', project.id)"
        >
          <AppIcon name="edit" :size="15" />
        </button>
        <button
          class="icon-btn icon-btn--danger"
          type="button"
          :aria-label="`删除「${project.name}」`"
          @click="emit('delete', project.id)"
        >
          <AppIcon name="trash" :size="15" />
        </button>
      </div>
    </footer>
  </article>
</template>

<style scoped>
.project-card {
  display: flex;
  flex-direction: column;
  padding: 20px 22px 0;
  transition: box-shadow 0.25s var(--ease), transform 0.25s var(--ease-pop);
}
.project-card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-3px);
}
.project-card__head {
  display: flex;
  align-items: flex-start;
  gap: 13px;
}
.project-card__title-wrap {
  flex: 1;
  min-width: 0;
}
.project-card__title {
  display: block;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
  transition: color 0.2s var(--ease);
}
.project-card__title:hover {
  color: var(--brand);
}
.project-card__desc {
  margin-top: 5px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.project-card__head .tag {
  flex-shrink: 0;
}
.project-card__progress {
  margin-top: 20px;
}
.project-card__progress-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.project-card__progress-label {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--ink-2);
}
.project-card__progress-label small {
  margin-left: 7px;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--surface-alt);
  font-size: 10px;
  font-weight: 600;
  color: var(--ink-3);
}
.project-card__pct {
  font-family: var(--font-latin);
  font-size: 22px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--tone, var(--brand));
}
.project-card__pct small {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-4);
}
.track {
  height: 8px;
  margin-top: 11px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
}
.track__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--tone, var(--brand));
  transition: width 0.5s var(--ease);
}
.project-card__task-count {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}
.project-card__dates {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 18px;
  padding: 12px 0;
  border-top: 1px solid var(--line-soft);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-2);
}
.project-card__dates span:first-child {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.project-card__dates-sep {
  color: var(--ink-4);
}
.project-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding: 12px 0 14px;
  border-top: 1px solid var(--line-soft);
}
.project-card__updated {
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
  font-variant-numeric: tabular-nums;
}
.project-card__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
.btn--sm {
  height: 30px;
  padding: 0 11px;
  font-size: 11.5px;
}
.btn--sm svg {
  width: 13px;
  height: 13px;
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

@media (max-width: 520px) {
  .project-card {
    padding: 18px 16px 0;
  }
}
</style>
