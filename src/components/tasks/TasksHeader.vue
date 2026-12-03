<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  total: number
  completed: number
  pending: number
  overdue: number
}>()

const emit = defineEmits<{ create: [] }>()
</script>

<template>
  <header class="tasks-head card">
    <div class="tasks-head__main">
      <div class="tasks-head__text">
        <div class="tasks-head__eyebrow">
          <span class="rule-accent"></span>
          <span class="eyebrow">TASKS / MINDSPACE WORKSPACE</span>
        </div>
        <h1 class="tasks-head__title">任务管理</h1>
        <p class="tasks-head__desc">把每件事情安排好，一步一步完成。</p>
      </div>
      <button class="btn btn--primary tasks-head__create" type="button" @click="emit('create')">
        <AppIcon name="plus" :size="15" />
        新建任务
      </button>
    </div>

    <div class="tasks-head__stats">
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--brand"></span>任务总数</span>
        <strong class="stat-cell__value">{{ total }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--mint"></span>已完成</span>
        <strong class="stat-cell__value">{{ completed }}</strong>
      </div>
      <div class="stat-cell stat-cell--last">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--sky"></span>未完成</span>
        <strong class="stat-cell__value">{{ pending }}</strong>
      </div>
      <p v-if="overdue > 0" class="tasks-head__alert">
        <AppIcon name="alert" :size="14" />
        {{ overdue }} 项任务已逾期
      </p>
    </div>
  </header>
</template>

<style scoped>
.tasks-head {
  padding: 30px 34px 24px;
}
.tasks-head__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}
.tasks-head__text {
  min-width: 0;
}
.tasks-head__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.tasks-head__title {
  margin-top: 18px;
  font-size: clamp(28px, 2.8vw, 36px);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.035em;
}
.tasks-head__desc {
  margin-top: 9px;
  font-size: 13.5px;
  color: var(--ink-2);
}
.tasks-head__create {
  flex-shrink: 0;
  margin-top: 4px;
}
.tasks-head__stats {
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
.stat-cell__value {
  font-family: var(--font-latin);
  font-size: 30px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.tasks-head__alert {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-left: auto;
  padding: 7px 13px;
  border-radius: 999px;
  background: var(--coral-soft);
  color: var(--coral-deep);
  font-size: 11.5px;
  font-weight: 700;
}

@media (max-width: 720px) {
  .tasks-head {
    padding: 24px 20px 20px;
  }
  .tasks-head__main {
    flex-direction: column;
    gap: 18px;
  }
  .tasks-head__create {
    margin-top: 0;
  }
  .tasks-head__stats {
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
  .tasks-head__alert {
    width: 100%;
    margin: 16px 0 0;
    justify-content: center;
  }
}
@media (max-width: 420px) {
  .stat-cell {
    padding-right: 10px;
    margin-right: 10px;
  }
  .stat-cell__label {
    font-size: 10.5px;
  }
}
</style>
