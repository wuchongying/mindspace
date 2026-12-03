<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { IconName } from '@/types'

const props = defineProps<{
  tasks: number
  projects: number
  notes: number
  ideas: number
  images: number
  lastBackupAt: string | null
  lastRestoreAt: string | null
  storageError: string | null
}>()

function formatTime(value: string | null): string {
  if (!value || Number.isNaN(Date.parse(value))) return '尚未备份'
  const date = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const cards = computed<{ label: string; eyebrow: string; value: number; icon: IconName; tone: string }[]>(() => [
  { label: '任务', eyebrow: 'TASKS', value: props.tasks, icon: 'tasks', tone: 'brand' },
  { label: '项目', eyebrow: 'PROJECTS', value: props.projects, icon: 'projects', tone: 'violet' },
  { label: '知识笔记', eyebrow: 'NOTES', value: props.notes, icon: 'notes', tone: 'sky' },
  { label: '灵感', eyebrow: 'IDEAS', value: props.ideas, icon: 'ideas', tone: 'amber' },
  { label: '图片资源', eyebrow: 'RESOURCES', value: props.images, icon: 'image', tone: 'mint' },
])
</script>

<template>
  <section class="overview card" aria-label="数据概况">
    <div class="panel-head">
      <div>
        <div class="eyebrow">DATA OVERVIEW</div>
        <h2 class="panel-head__title">数据概况</h2>
      </div>
      <span class="overview__live"><span class="dot"></span> 读取当前真实数据</span>
    </div>

    <div v-if="storageError" class="overview__warning">
      <AppIcon name="alert" :size="15" />
      <span>{{ storageError }}</span>
    </div>

    <div class="overview__grid">
      <div v-for="item in cards" :key="item.label" class="overview__cell">
        <span class="icon-tile" :class="`icon-tile--${item.tone}`">
          <AppIcon :name="item.icon" :size="17" />
        </span>
        <div class="overview__cell-body">
          <span class="overview__label">{{ item.label }}</span>
          <strong class="overview__value">{{ item.value }}</strong>
        </div>
        <span class="overview__eyebrow eyebrow">{{ item.eyebrow }}</span>
      </div>

      <div class="overview__cell overview__cell--time">
        <span class="icon-tile icon-tile--coral">
          <AppIcon name="clock" :size="17" />
        </span>
        <div class="overview__cell-body">
          <span class="overview__label">最近备份时间</span>
          <strong class="overview__time">{{ formatTime(lastBackupAt) }}</strong>
          <span v-if="lastRestoreAt" class="overview__sub">最近恢复：{{ formatTime(lastRestoreAt) }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.overview {
  padding: 24px 28px 26px;
}
.panel-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 17px;
  border-bottom: 1px solid var(--line);
}
.panel-head__title {
  margin-top: 8px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.overview__live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--mint-deep);
}
.overview__live .dot {
  background: var(--mint);
}
.overview__warning {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding: 10px 14px;
  border-radius: var(--r-sm);
  background: var(--coral-soft);
  color: var(--coral-deep);
  font-size: 12px;
  font-weight: 600;
}
.overview__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 20px;
}
.overview__cell {
  position: relative;
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 15px 16px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.overview__cell-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.overview__label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.overview__value {
  margin-top: 2px;
  font-family: var(--font-latin);
  font-size: 24px;
  font-weight: 800;
  line-height: 1.15;
  color: var(--ink);
}
.overview__time {
  margin-top: 3px;
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}
.overview__sub {
  margin-top: 3px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.overview__eyebrow {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 8.5px;
  opacity: 0.72;
}
@media (max-width: 900px) {
  .overview__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 620px) {
  .overview {
    padding: 20px 18px 22px;
  }
  .overview__grid {
    gap: 10px;
    margin-top: 16px;
  }
  .overview__cell {
    padding: 12px 12px;
    gap: 10px;
  }
  .overview__cell .icon-tile {
    width: 32px;
    height: 32px;
    border-radius: 10px;
  }
  .overview__value {
    font-size: 20px;
  }
  .overview__time {
    font-size: 12.5px;
  }
  .overview__eyebrow {
    display: none;
  }
}
</style>
