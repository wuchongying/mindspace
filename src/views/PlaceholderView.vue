<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useUiStore } from '@/stores/ui'
import type { IconName } from '@/types'

const route = useRoute()
const ui = useUiStore()

const title = computed(() => route.meta.title ?? '即将上线')
const eyebrow = computed(() => route.meta.eyebrow ?? 'WORKSPACE')
const description = computed(() => route.meta.description ?? '这个空间正在准备中。')
const icon = computed<IconName>(() => route.meta.icon ?? 'overview')
const highlights = computed(() => route.meta.highlights ?? [])
</script>

<template>
  <div class="placeholder">
    <section class="placeholder__hero card">
      <div class="placeholder__eyebrow">
        <span class="rule-accent"></span>
        <span class="eyebrow">PHASE 02 · COMING NEXT</span>
      </div>

      <div class="placeholder__head">
        <div>
          <h1 class="placeholder__title">{{ title }}</h1>
          <p class="placeholder__en eyebrow">{{ eyebrow }} / MINDSPACE WORKSPACE</p>
        </div>
        <div class="icon-tile icon-tile--brand placeholder__icon">
          <AppIcon :name="icon" :size="27" />
        </div>
      </div>

      <p class="placeholder__desc">{{ description }}</p>

      <div class="placeholder__actions">
        <RouterLink to="/" class="btn btn--primary">
          <AppIcon name="chevron-left" :size="15" />
          返回总览
        </RouterLink>
        <button class="btn btn--quiet" type="button" @click="ui.openQuickAdd()">
          <AppIcon name="plus" :size="15" />
          新建任务
        </button>
      </div>
    </section>

    <section class="placeholder__plan card">
      <div class="placeholder__plan-head">
        <div>
          <div class="eyebrow">PLANNED FOR THIS SPACE</div>
          <h2 class="placeholder__plan-title">下一阶段，这里会有</h2>
        </div>
        <span class="placeholder__phase eyebrow">IN PROGRESS</span>
      </div>

      <ul class="plan-list">
        <li v-for="(item, index) in highlights" :key="item" class="plan-row">
          <span class="plan-row__num">0{{ index + 1 }}</span>
          <span class="plan-row__text">{{ item }}</span>
          <span class="plan-row__dash"></span>
        </li>
      </ul>

      <p class="placeholder__note">
        任务、项目、知识笔记、灵感与系统设置模块均已上线，其余空间会陆续开放，先保留一个设计统一的占位位置。
      </p>
    </section>
  </div>
</template>

<style scoped>
.placeholder {
  display: grid;
  gap: 20px;
  max-width: 880px;
}
.placeholder__hero {
  padding: 38px 42px 36px;
}
.placeholder__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.placeholder__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  margin-top: 26px;
}
.placeholder__title {
  font-size: 40px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.25;
}
.placeholder__en {
  margin-top: 10px;
}
.placeholder__icon {
  width: 60px;
  height: 60px;
  border-radius: 18px;
}
.placeholder__icon :deep(svg) {
  width: 28px;
  height: 28px;
}
.placeholder__desc {
  max-width: 560px;
  margin-top: 24px;
  font-size: 14px;
  line-height: 1.85;
  color: var(--ink-2);
}
.placeholder__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 28px;
}

.placeholder__plan {
  padding: 26px 42px 24px;
}
.placeholder__plan-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
}
.placeholder__plan-title {
  margin-top: 8px;
  font-size: 18px;
  font-weight: 700;
}
.placeholder__phase {
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
}
.plan-row {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 2px;
  border-bottom: 1px solid var(--line-soft);
}
.plan-row:last-child {
  border-bottom: 0;
}
.plan-row__num {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--brand-soft);
  color: var(--brand);
  font-family: var(--font-latin);
  font-size: 11px;
  font-weight: 800;
}
.plan-row__text {
  font-size: 13.5px;
  font-weight: 600;
}
.plan-row__dash {
  flex: 1;
  height: 1px;
  background: var(--line-soft);
}
.placeholder__note {
  margin-top: 18px;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--ink-3);
}

@media (max-width: 720px) {
  .placeholder__hero,
  .placeholder__plan {
    padding: 26px 22px 24px;
  }
  .placeholder__title {
    font-size: 30px;
  }
  .placeholder__icon {
    width: 48px;
    height: 48px;
  }
}
</style>
