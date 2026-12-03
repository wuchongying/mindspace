<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

/** Four live statistics, mirroring NotesHeader / ProjectsHeader exactly so the
 *  ideas page reads as part of the same product. */
defineProps<{
  total: number
  favorite: number
  converted: number
  recent: number
}>()

const emit = defineEmits<{ create: [] }>()
</script>

<template>
  <header class="ideas-head card">
    <div class="ideas-head__main">
      <div class="ideas-head__text">
        <div class="ideas-head__eyebrow">
          <span class="rule-accent"></span>
          <span class="eyebrow">IDEAS / MINDSPACE WORKSPACE</span>
        </div>
        <h1 class="ideas-head__title">灵感收集</h1>
        <p class="ideas-head__desc">那些还没成形的好点子，先记下来，再慢慢长成任务。</p>
      </div>
      <button class="btn btn--primary ideas-head__create" type="button" @click="emit('create')">
        <AppIcon name="plus" :size="15" />
        新建灵感
      </button>
    </div>

    <div class="ideas-head__stats">
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--brand"></span>灵感总数</span>
        <strong class="stat-cell__value">{{ total }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--amber"></span>我的收藏</span>
        <strong class="stat-cell__value">{{ favorite }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--mint"></span>已转化任务</span>
        <strong class="stat-cell__value">{{ converted }}</strong>
      </div>
      <div class="stat-cell stat-cell--last">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--violet"></span>最近新增</span>
        <strong class="stat-cell__value">{{ recent }}<small class="stat-cell__unit">条 / 7 天</small></strong>
      </div>
    </div>
  </header>
</template>

<style scoped>
.ideas-head {
  padding: 30px 34px 24px;
}
.ideas-head__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}
.ideas-head__text {
  min-width: 0;
}
.ideas-head__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ideas-head__title {
  margin-top: 18px;
  font-size: clamp(28px, 2.8vw, 36px);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.035em;
}
.ideas-head__desc {
  margin-top: 9px;
  font-size: 13.5px;
  color: var(--ink-2);
}
.ideas-head__create {
  flex-shrink: 0;
  margin-top: 4px;
}
.ideas-head__stats {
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
.stat-cell__dot--amber {
  background: var(--amber);
}
.stat-cell__dot--mint {
  background: var(--mint);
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
  margin-left: 5px;
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--ink-4);
}

@media (max-width: 720px) {
  .ideas-head {
    padding: 24px 20px 20px;
  }
  .ideas-head__main {
    flex-direction: column;
    gap: 18px;
  }
  .ideas-head__create {
    margin-top: 0;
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
  /* Four stats in one row force labels to wrap; 2×2 stays readable. */
  .ideas-head__stats {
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
