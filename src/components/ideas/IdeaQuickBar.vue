<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { ideaQuickFilterOptions } from '@/config/ideas'
import type { IdeaQuickFilter } from '@/types'

defineProps<{
  active: IdeaQuickFilter
  counts: Record<IdeaQuickFilter, number>
}>()

const emit = defineEmits<{
  'update:active': [value: IdeaQuickFilter]
  manage: []
}>()
</script>

<template>
  <div class="quick-bar">
    <div class="quick-bar__label">
      <AppIcon name="ideas" :size="15" />
      <span class="eyebrow">SCOPE</span>
    </div>

    <div class="quick-bar__tabs" role="group" aria-label="灵感范围筛选">
      <button
        v-for="option in ideaQuickFilterOptions"
        :key="option.value"
        type="button"
        class="quick-tab"
        :class="{ 'is-active': active === option.value }"
        :aria-pressed="active === option.value"
        @click="emit('update:active', option.value)"
      >
        {{ option.label }}
        <span class="quick-tab__count">{{ counts[option.value] ?? 0 }}</span>
      </button>
    </div>

    <button type="button" class="quick-bar__manage" @click="emit('manage')">
      <AppIcon name="settings" :size="14" />
      管理分类
    </button>
  </div>
</template>

<style scoped>
.quick-bar {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px 24px 16px;
  border-bottom: 1px solid var(--line);
}
.quick-bar__label {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  padding-top: 9px;
  color: var(--ink-3);
}
.quick-bar__label svg {
  color: var(--brand);
}
.quick-bar__tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.quick-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 13px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-alt);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  white-space: nowrap;
  transition: background 0.2s var(--ease), color 0.2s var(--ease),
    border-color 0.2s var(--ease), box-shadow 0.2s var(--ease);
}
.quick-tab:hover {
  border-color: var(--brand-tint);
  color: var(--brand);
}
.quick-tab.is-active {
  background: var(--brand-soft);
  border-color: var(--brand-tint);
  color: var(--brand-deep);
  box-shadow: 0 2px 8px rgba(31, 58, 120, 0.06);
}
.quick-tab__count {
  font-family: var(--font-latin);
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ink-4);
}
.quick-tab.is-active .quick-tab__count {
  color: var(--brand);
}
.quick-bar__manage {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-2);
  white-space: nowrap;
  transition: background 0.2s var(--ease), color 0.2s var(--ease),
    border-color 0.2s var(--ease);
}
.quick-bar__manage:hover {
  background: var(--brand-soft);
  border-color: var(--brand-tint);
  color: var(--brand-deep);
}

@media (max-width: 900px) {
  .quick-bar {
    flex-wrap: wrap;
    padding: 16px 18px 14px;
  }
  .quick-bar__label {
    display: none;
  }
  .quick-bar__tabs {
    flex: 1 1 100%;
    order: 2;
  }
  .quick-bar__manage {
    order: 1;
    margin-left: auto;
  }
}
</style>
