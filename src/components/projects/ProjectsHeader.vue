<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  total: number
  inProgress: number
  completed: number
  averageProgress: number
}>()

const emit = defineEmits<{ create: [] }>()
</script>

<template>
  <header class="projects-head card">
    <div class="projects-head__main">
      <div class="projects-head__text">
        <div class="projects-head__eyebrow">
          <span class="rule-accent"></span>
          <span class="eyebrow">PROJECTS / MINDSPACE WORKSPACE</span>
        </div>
        <h1 class="projects-head__title">项目管理</h1>
        <p class="projects-head__desc">把长期的事拆成任务，进度自然浮现。</p>
      </div>
      <button class="btn btn--primary projects-head__create" type="button" @click="emit('create')">
        <AppIcon name="plus" :size="15" />
        新建项目
      </button>
    </div>

    <div class="projects-head__stats">
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--brand"></span>项目总数</span>
        <strong class="stat-cell__value">{{ total }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--sky"></span>进行中项目</span>
        <strong class="stat-cell__value">{{ inProgress }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--mint"></span>已完成项目</span>
        <strong class="stat-cell__value">{{ completed }}</strong>
      </div>
      <div class="stat-cell stat-cell--last">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--violet"></span>项目平均进度</span>
        <strong class="stat-cell__value">{{ averageProgress }}<small class="stat-cell__unit">%</small></strong>
      </div>
    </div>
  </header>
</template>

<style scoped>
.projects-head {
  padding: 30px 34px 24px;
}
.projects-head__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}
.projects-head__text {
  min-width: 0;
}
.projects-head__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.projects-head__title {
  margin-top: 18px;
  font-size: clamp(28px, 2.8vw, 36px);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.035em;
}
.projects-head__desc {
  margin-top: 9px;
  font-size: 13.5px;
  color: var(--ink-2);
}
.projects-head__create {
  flex-shrink: 0;
  margin-top: 4px;
}
.projects-head__stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0;
  margin-top: 28px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.stat-cell {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 128px;
  padding-right: 26px;
  margin-right: 26px;
  border-right: 1px solid var(--line);
}
.stat-cell--last {
  border-right: 0;
  margin-right: 0;
  padding-right: 0;
}
.stat-cell__label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.stat-cell__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.stat-cell__dot--brand {
  background: var(--brand);
}
.stat-cell__dot--mint {
  background: var(--mint);
}
.stat-cell__dot--sky {
  background: var(--sky);
}
.stat-cell__dot--violet {
  background: var(--violet);
}
.stat-cell__value {
  font-family: var(--font-latin);
  font-size: 30px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.stat-cell__unit {
  margin-left: 3px;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink-3);
}

@media (max-width: 720px) {
  .projects-head {
    padding: 24px 20px 20px;
  }
  .projects-head__main {
    flex-direction: column;
    gap: 18px;
  }
  .projects-head__create {
    margin-top: 0;
  }
  .projects-head__stats {
    margin-top: 22px;
  }
  .stat-cell {
    min-width: 0;
    flex: 1;
    padding-right: 14px;
    margin-right: 14px;
  }
  .stat-cell__value {
    font-size: 25px;
  }
}
@media (max-width: 620px) {
  /* Four stats in a single row force the labels to wrap; a 2×2 grid keeps
     every number and label comfortably readable on a phone. */
  .projects-head__stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 18px;
    margin-top: 20px;
  }
  .stat-cell,
  .stat-cell--last {
    border-right: 0;
    margin-right: 0;
    padding-right: 0;
  }
}
@media (max-width: 420px) {
  .stat-cell__label {
    font-size: 10.5px;
  }
}
</style>
