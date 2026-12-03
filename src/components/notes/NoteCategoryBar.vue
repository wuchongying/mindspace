<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { UNCATEGORIZED_LABEL } from '@/config/notes'
import type { NoteCategory } from '@/types'

defineProps<{
  categories: NoteCategory[]
  counts: Record<string, number>
  active: string
}>()

const emit = defineEmits<{
  'update:active': [value: string]
  manage: []
}>()
</script>

<template>
  <div class="cat-bar">
    <div class="cat-bar__label">
      <AppIcon name="folder" :size="15" />
      <span class="eyebrow">CATEGORIES</span>
    </div>

    <div class="cat-bar__tabs" role="group" aria-label="按分类筛选">
      <button
        type="button"
        class="cat-tab"
        :class="{ 'is-active': active === 'all' }"
        :aria-pressed="active === 'all'"
        @click="emit('update:active', 'all')"
      >
        全部笔记
        <span class="cat-tab__count">{{ counts.all ?? 0 }}</span>
      </button>
      <button
        v-for="category in categories"
        :key="category.id"
        type="button"
        class="cat-tab"
        :class="{ 'is-active': active === category.id }"
        :aria-pressed="active === category.id"
        @click="emit('update:active', category.id)"
      >
        {{ category.name }}
        <span class="cat-tab__count">{{ counts[category.id] ?? 0 }}</span>
      </button>
      <button
        v-if="(counts.uncategorized ?? 0) > 0"
        type="button"
        class="cat-tab cat-tab--muted"
        :class="{ 'is-active': active === 'uncategorized' }"
        :aria-pressed="active === 'uncategorized'"
        @click="emit('update:active', 'uncategorized')"
      >
        {{ UNCATEGORIZED_LABEL }}
        <span class="cat-tab__count">{{ counts.uncategorized }}</span>
      </button>
    </div>

    <button type="button" class="cat-bar__manage" @click="emit('manage')">
      <AppIcon name="settings" :size="14" />
      管理分类
    </button>
  </div>
</template>

<style scoped>
.cat-bar {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px 24px 16px;
  border-bottom: 1px solid var(--line);
}
.cat-bar__label {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  padding-top: 9px;
  color: var(--ink-3);
}
.cat-bar__label svg {
  color: var(--brand);
}
.cat-bar__tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.cat-tab {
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
.cat-tab:hover {
  border-color: var(--brand-tint);
  color: var(--brand);
}
.cat-tab.is-active {
  background: var(--brand-soft);
  border-color: var(--brand-tint);
  color: var(--brand-deep);
  box-shadow: 0 2px 8px rgba(31, 58, 120, 0.06);
}
.cat-tab--muted {
  border-style: dashed;
}
.cat-tab__count {
  font-family: var(--font-latin);
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ink-4);
}
.cat-tab.is-active .cat-tab__count {
  color: var(--brand);
}
.cat-bar__manage {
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
.cat-bar__manage:hover {
  background: var(--brand-soft);
  border-color: var(--brand-tint);
  color: var(--brand-deep);
}

@media (max-width: 900px) {
  .cat-bar {
    flex-wrap: wrap;
    padding: 16px 18px 14px;
  }
  .cat-bar__label {
    display: none;
  }
  .cat-bar__tabs {
    flex: 1 1 100%;
    order: 2;
  }
  .cat-bar__manage {
    order: 1;
    margin-left: auto;
  }
}
</style>
