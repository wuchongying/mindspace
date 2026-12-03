<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()

const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

const dateText = computed(() => {
  const now = new Date()
  return `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${weekdays[now.getDay()]}`
})

const pageTitle = computed(() => route.meta.title ?? '总览')
</script>

<template>
  <header class="topbar">
    <div class="topbar__left">
      <button class="topbar__menu" aria-label="打开导航" @click="ui.toggleSidebar()">
        <AppIcon name="menu" :size="20" />
      </button>
      <div class="topbar__crumb">
        <span class="eyebrow">WORKSPACE</span>
        <span class="topbar__sep">/</span>
        <span class="topbar__page">{{ pageTitle }}</span>
        <span class="topbar__dot"></span>
        <span class="topbar__en eyebrow">PERSONAL WORKSPACE</span>
      </div>
    </div>

    <div class="topbar__right">
      <div class="topbar__date">
        <AppIcon name="calendar" :size="15" />
        <span>{{ dateText }}</span>
      </div>
      <span class="topbar__divider"></span>
      <button class="btn btn--primary" @click="ui.openQuickAdd()">
        <AppIcon name="plus" :size="15" />
        <span>新建任务</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  height: var(--topbar-h);
  padding: 0 44px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.topbar__left,
.topbar__right,
.topbar__crumb,
.topbar__date {
  display: flex;
  align-items: center;
}
.topbar__crumb {
  gap: 11px;
  min-width: 0;
}
.topbar__sep {
  color: var(--ink-4);
  font-size: 13px;
}
.topbar__page {
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}
.topbar__dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--ink-4);
  margin: 0 2px;
}
.topbar__right {
  gap: 16px;
  flex-shrink: 0;
}
.topbar__date {
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
  white-space: nowrap;
}
.topbar__date svg {
  color: var(--brand);
}
.topbar__divider {
  width: 1px;
  height: 20px;
  background: var(--line-strong);
}
.topbar__menu {
  display: none;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 10px;
  color: var(--ink);
  margin-right: 12px;
}
.topbar__menu:hover {
  background: var(--paper);
}

@media (max-width: 1180px) {
  .topbar__en,
  .topbar__dot {
    display: none;
  }
}
@media (max-width: 1024px) {
  .topbar {
    padding: 0 28px;
  }
  .topbar__menu {
    display: grid;
  }
}
@media (max-width: 720px) {
  .topbar {
    height: 64px;
    padding: 0 16px;
  }
  .topbar__date {
    width: 34px;
    height: 34px;
    padding: 0;
    justify-content: center;
  }
  .topbar__date span,
  .topbar__divider {
    display: none;
  }
  .topbar__right {
    gap: 10px;
  }
  .topbar__crumb .eyebrow,
  .topbar__sep {
    display: none;
  }
  .topbar__page {
    font-size: 15px;
  }
  .btn {
    height: 36px;
    padding: 0 13px;
    font-size: 12.5px;
  }
}
</style>
