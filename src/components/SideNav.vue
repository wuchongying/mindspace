<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { settingsNav, workspaceNav } from '@/config/navigation'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const route = useRoute()
const ui = useUiStore()
const workspace = useWorkspaceStore()

// Phase 2: the sidebar rhythm now follows the real today-scoped task data.
const doneCount = computed(() => workspace.todayCompletedCount)
const totalCount = computed(() => workspace.todayAllTasks.length)
const completion = computed(() => workspace.taskCompletion)

function isActive(path: string) {
  return path === '/' ? route.path === '/' : route.path.startsWith(path)
}

function openQuickAdd() {
  ui.closeSidebar()
  ui.openQuickAdd()
}
</script>

<template>
  <aside class="sidenav" :class="{ 'is-open': ui.sidebarOpen }">
    <div class="sidenav__brand">
      <div class="brand__mark" aria-hidden="true">M</div>
      <div class="brand__text">
        <div class="brand__name">MINDSPACE</div>
        <div class="brand__sub">PERSONAL WORKSPACE</div>
      </div>
      <button class="sidenav__close" aria-label="关闭导航" @click="ui.closeSidebar()">
        <AppIcon name="close" :size="18" />
      </button>
    </div>

    <nav class="sidenav__nav" aria-label="工作区导航">
      <div class="nav-group__label eyebrow">WORKSPACE</div>
      <RouterLink
        v-for="item in workspaceNav"
        :key="item.name"
        :to="item.path"
        class="nav-item"
        :class="{ 'is-active': isActive(item.path) }"
        :aria-current="isActive(item.path) ? 'page' : undefined"
        @click="ui.closeSidebar()"
      >
        <AppIcon :name="item.icon" :size="18" class="nav-item__icon" />
        <span class="nav-item__label">{{ item.label }}</span>
        <span class="nav-item__en">{{ item.eyebrow }}</span>
      </RouterLink>

      <div class="side-quick">
        <div class="eyebrow side-quick__label">QUICK ACTIONS</div>
        <button type="button" class="quick-item" @click="openQuickAdd()">
          <AppIcon name="plus" :size="16" />
          <span>新增任务</span>
          <AppIcon name="arrow-up-right" :size="13" class="quick-item__arrow" />
        </button>
        <RouterLink to="/#idea-capture" class="quick-item" @click="ui.closeSidebar()">
          <AppIcon name="spark" :size="16" />
          <span>记录灵感</span>
          <AppIcon name="arrow-up-right" :size="13" class="quick-item__arrow" />
        </RouterLink>
      </div>
    </nav>

    <div class="sidenav__bottom">
      <div class="side-progress">
        <div class="side-progress__top">
          <span class="eyebrow">TODAY'S RHYTHM</span>
          <span class="side-progress__count">{{ doneCount }}/{{ totalCount }}</span>
        </div>
        <div class="side-progress__track">
          <div class="side-progress__fill" :style="{ width: `${completion}%` }"></div>
        </div>
        <p class="side-progress__note">今天已完成 {{ doneCount }} 项任务</p>
      </div>

      <RouterLink
        :to="settingsNav.path"
        class="nav-item nav-item--settings"
        :class="{ 'is-active': isActive(settingsNav.path) }"
        :aria-current="isActive(settingsNav.path) ? 'page' : undefined"
        @click="ui.closeSidebar()"
      >
        <AppIcon :name="settingsNav.icon" :size="18" class="nav-item__icon" />
        <span class="nav-item__label">{{ settingsNav.label }}</span>
        <span class="nav-item__en">{{ settingsNav.eyebrow }}</span>
      </RouterLink>

      <p class="sidenav__sign">让每天的工作，更有条理。</p>
    </div>
  </aside>
</template>

<style scoped>
.sidenav {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 40;
  width: var(--sidebar-w);
  display: flex;
  flex-direction: column;
  background: var(--sidebar);
  border-right: 1px solid var(--line);
  padding: 28px 16px 20px;
}

/* Brand */
.sidenav__brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 10px 28px;
}
.brand__mark {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 13px;
  background: var(--brand);
  color: #fff;
  font-family: var(--font-latin);
  font-size: 22px;
  font-weight: 800;
  line-height: 1;
  box-shadow: 0 6px 14px rgba(59, 108, 246, 0.24);
}
.brand__mark::after {
  content: '';
  position: absolute;
  right: -3px;
  top: -3px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--amber);
  border: 2px solid var(--surface);
}
.brand__text {
  min-width: 0;
}
.brand__name {
  font-family: var(--font-latin);
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.1em;
  line-height: 1.25;
  color: var(--ink);
}
.brand__sub {
  margin-top: 3px;
  font-family: var(--font-latin);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--ink-4);
  white-space: nowrap;
}
.sidenav__close {
  display: none;
  margin-left: auto;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 9px;
  color: var(--ink-2);
}
.sidenav__close:hover {
  background: var(--paper-deep);
}

/* Nav group */
.sidenav__nav {
  flex: 1;
}
.nav-group__label {
  padding: 0 12px 12px;
  color: var(--ink-4);
}
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 44px;
  padding: 0 12px;
  margin-bottom: 4px;
  border-radius: var(--r-sm);
  color: var(--ink-2);
  font-size: 13.5px;
  font-weight: 600;
  transition: background 0.2s var(--ease), color 0.2s var(--ease);
}
.nav-item:hover {
  background: var(--paper);
  color: var(--ink);
}
.nav-item__icon {
  flex-shrink: 0;
  opacity: 0.9;
}
.nav-item__label {
  flex: 1;
}
.nav-item__en {
  font-family: var(--font-latin);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--ink-4);
  opacity: 0;
  transition: opacity 0.2s var(--ease);
}
.nav-item:hover .nav-item__en {
  opacity: 1;
}
.nav-item.is-active {
  background: var(--brand-soft);
  color: var(--brand-deep);
}
.nav-item.is-active .nav-item__icon {
  opacity: 1;
}
.nav-item.is-active .nav-item__en {
  color: var(--brand);
  opacity: 1;
}
.nav-item.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--brand);
}

/* Quick actions */
.side-quick {
  margin-top: 32px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.side-quick__label {
  padding: 0 12px 10px;
  color: var(--ink-4);
}
.quick-item {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  height: 38px;
  padding: 0 12px;
  border-radius: var(--r-sm);
  color: var(--ink-2);
  font-size: 12.5px;
  font-weight: 600;
  text-align: left;
  transition: background 0.2s var(--ease), color 0.2s var(--ease);
}
.quick-item > span {
  flex: 1;
}
.quick-item:hover {
  background: var(--paper);
  color: var(--brand);
}
.quick-item__arrow {
  color: var(--ink-4);
  opacity: 0;
  transition: opacity 0.2s var(--ease), color 0.2s var(--ease);
}
.quick-item:hover .quick-item__arrow {
  opacity: 1;
  color: var(--brand);
}

/* Bottom */
.sidenav__bottom {
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.side-progress {
  margin: 0 10px 18px;
  padding: 14px 14px 13px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.side-progress__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.side-progress__count {
  font-family: var(--font-latin);
  font-size: 14px;
  font-weight: 800;
  color: var(--brand);
}
.side-progress__track {
  height: 6px;
  margin-top: 10px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
}
.side-progress__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--brand);
  transition: width 0.4s var(--ease);
}
.side-progress__note {
  margin-top: 9px;
  font-size: 11px;
  color: var(--ink-3);
}
.nav-item--settings {
  margin-bottom: 0;
}
.sidenav__sign {
  margin-top: 18px;
  padding: 0 12px;
  font-size: 11px;
  color: var(--ink-4);
}

@media (max-width: 1024px) {
  .sidenav {
    transform: translateX(-100%);
    transition: transform 0.28s var(--ease);
    box-shadow: var(--shadow-float);
    padding-top: 24px;
  }
  .sidenav.is-open {
    transform: translateX(0);
  }
  .sidenav__close {
    display: grid;
  }
  .nav-item__en {
    opacity: 1;
  }
}

@media (max-width: 420px) {
  .sidenav {
    width: min(84vw, 280px);
  }
}
</style>
