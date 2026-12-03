<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

/** Four live statistics, mirroring ProjectsHeader's visual structure exactly. */
defineProps<{
  total: number
  favorite: number
  pinned: number
  recent: number
}>()

const emit = defineEmits<{ create: [] }>()
</script>

<template>
  <header class="notes-head card">
    <div class="notes-head__main">
      <div class="notes-head__text">
        <div class="notes-head__eyebrow">
          <span class="rule-accent"></span>
          <span class="eyebrow">NOTES / MINDSPACE WORKSPACE</span>
        </div>
        <h1 class="notes-head__title">知识笔记</h1>
        <p class="notes-head__desc">沉淀读过、想过、写过的东西，让知识可以被再次找到。</p>
      </div>
      <button class="btn btn--primary notes-head__create" type="button" @click="emit('create')">
        <AppIcon name="plus" :size="15" />
        新建笔记
      </button>
    </div>

    <div class="notes-head__stats">
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--brand"></span>笔记总数</span>
        <strong class="stat-cell__value">{{ total }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--amber"></span>我的收藏</span>
        <strong class="stat-cell__value">{{ favorite }}</strong>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--violet"></span>已置顶笔记</span>
        <strong class="stat-cell__value">{{ pinned }}</strong>
      </div>
      <div class="stat-cell stat-cell--last">
        <span class="stat-cell__label"><span class="stat-cell__dot stat-cell__dot--mint"></span>最近新增</span>
        <strong class="stat-cell__value">{{ recent }}<small class="stat-cell__unit">篇 / 7 天</small></strong>
      </div>
    </div>
  </header>
</template>

<style scoped>
.notes-head {
  padding: 30px 34px 24px;
}
.notes-head__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}
.notes-head__text {
  min-width: 0;
}
.notes-head__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.notes-head__title {
  margin-top: 18px;
  font-size: clamp(28px, 2.8vw, 36px);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.035em;
}
.notes-head__desc {
  margin-top: 9px;
  font-size: 13.5px;
  color: var(--ink-2);
}
.notes-head__create {
  flex-shrink: 0;
  margin-top: 4px;
}
.notes-head__stats {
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
.stat-cell__dot--violet {
  background: var(--violet);
}
.stat-cell__dot--mint {
  background: var(--mint);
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
  .notes-head {
    padding: 24px 20px 20px;
  }
  .notes-head__main {
    flex-direction: column;
    gap: 18px;
  }
  .notes-head__create {
    margin-top: 0;
  }
  .notes-head__stats {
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
  /* Four stats in one row force labels to wrap; a 2×2 grid keeps them readable. */
  .notes-head__stats {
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
