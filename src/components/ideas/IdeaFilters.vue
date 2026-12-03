<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { ideaSortOptions, UNCATEGORIZED_IDEA_LABEL } from '@/config/ideas'
import type {
  IdeaCategory,
  IdeaCategoryFilter,
  IdeaProjectFilter,
  IdeaSort,
  IdeaTagFilter,
  Project,
} from '@/types'

/** IDs are prefixed `filter-idea-*` on purpose: the create / edit form uses
 *  `idea-*` and a duplicate id would make native selects write to the wrong
 *  control (a real bug found and fixed during the notes phase). */
defineProps<{
  keyword: string
  category: IdeaCategoryFilter
  tag: IdeaTagFilter
  project: IdeaProjectFilter
  sort: IdeaSort
  categories: IdeaCategory[]
  tags: string[]
  projects: Project[]
  categoryCounts: Record<string, number>
  resultCount: number
  totalCount: number
  hasActiveFilters: boolean
}>()

const emit = defineEmits<{
  'update:keyword': [value: string]
  'update:category': [value: IdeaCategoryFilter]
  'update:tag': [value: IdeaTagFilter]
  'update:project': [value: IdeaProjectFilter]
  'update:sort': [value: IdeaSort]
  reset: []
}>()

function onKeyword(e: Event) {
  emit('update:keyword', (e.target as HTMLInputElement).value)
}
function onCategory(e: Event) {
  emit('update:category', (e.target as HTMLSelectElement).value)
}
function onTag(e: Event) {
  emit('update:tag', (e.target as HTMLSelectElement).value)
}
function onProject(e: Event) {
  emit('update:project', (e.target as HTMLSelectElement).value)
}
function onSort(e: Event) {
  emit('update:sort', (e.target as HTMLSelectElement).value as IdeaSort)
}
</script>

<template>
  <div class="filters">
    <div class="filters__row">
      <div class="filter-search">
        <label class="sr-only" for="filter-idea-search">搜索灵感标题、正文或标签</label>
        <AppIcon name="search" :size="16" class="filter-search__icon" />
        <input
          id="filter-idea-search"
          class="filter-search__input"
          type="search"
          :value="keyword"
          placeholder="搜索灵感标题、正文或标签"
          autocomplete="off"
          @input="onKeyword"
        />
      </div>
    </div>

    <div class="filters__tools">
      <div class="filter-select">
        <label class="sr-only" for="filter-idea-category">按分类筛选</label>
        <AppIcon name="folder" :size="14" class="filter-select__lead" />
        <select
          id="filter-idea-category"
          class="filter-select__input"
          :value="category"
          @change="onCategory"
        >
          <option value="all">全部分类</option>
          <option
            v-for="item in categories"
            :key="item.id"
            :value="item.id"
          >
            {{ item.name }}（{{ categoryCounts[item.id] ?? 0 }}）
          </option>
          <option value="uncategorized">{{ UNCATEGORIZED_IDEA_LABEL }}</option>
        </select>
        <AppIcon name="chevron-down" :size="13" class="filter-select__chevron" />
      </div>

      <div class="filter-select">
        <label class="sr-only" for="filter-idea-tag">按标签筛选</label>
        <AppIcon name="tag" :size="14" class="filter-select__lead" />
        <select id="filter-idea-tag" class="filter-select__input" :value="tag" @change="onTag">
          <option value="all">全部标签</option>
          <option v-for="item in tags" :key="item" :value="item">{{ item }}</option>
        </select>
        <AppIcon name="chevron-down" :size="13" class="filter-select__chevron" />
      </div>

      <div class="filter-select">
        <label class="sr-only" for="filter-idea-project">按项目筛选</label>
        <AppIcon name="link" :size="14" class="filter-select__lead" />
        <select
          id="filter-idea-project"
          class="filter-select__input"
          :value="project"
          @change="onProject"
        >
          <option value="all">全部项目</option>
          <option value="unlinked">未关联项目</option>
          <option v-for="item in projects" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
        <AppIcon name="chevron-down" :size="13" class="filter-select__chevron" />
      </div>

      <div class="filter-select">
        <label class="sr-only" for="filter-idea-sort">排序方式</label>
        <AppIcon name="sort" :size="14" class="filter-select__lead" />
        <select id="filter-idea-sort" class="filter-select__input" :value="sort" @change="onSort">
          <option v-for="option in ideaSortOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
        <AppIcon name="chevron-down" :size="13" class="filter-select__chevron" />
      </div>
    </div>

    <div class="filters__result">
      <span>显示 {{ resultCount }} / {{ totalCount }} 条灵感</span>
      <button v-if="hasActiveFilters" type="button" class="filters__reset" @click="emit('reset')">
        清除筛选
      </button>
    </div>
  </div>
</template>

<style scoped>
.filters {
  padding: 16px 24px 14px;
}
.filters__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.filters__tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 12px;
}
.filter-search {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 100%;
  min-width: 190px;
}
.filter-search__icon {
  position: absolute;
  left: 12px;
  color: var(--ink-3);
  pointer-events: none;
}
.filter-search__input {
  width: 100%;
  height: 38px;
  padding: 0 12px 0 36px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  font-size: 12.5px;
  color: var(--ink);
  outline: none;
  transition: border-color 0.2s var(--ease), background 0.2s var(--ease),
    box-shadow 0.2s var(--ease);
}
.filter-search__input::placeholder {
  color: var(--ink-4);
}
.filter-search__input:hover,
.filter-search__input:focus {
  border-color: var(--brand);
  background: var(--surface);
  box-shadow: 0 0 0 3px rgba(59, 108, 246, 0.08);
}
.filter-select {
  position: relative;
  display: flex;
  align-items: center;
}
.filter-select__lead {
  position: absolute;
  left: 11px;
  color: var(--ink-3);
  pointer-events: none;
}
.filter-select__input {
  appearance: none;
  height: 38px;
  max-width: 190px;
  padding: 0 30px 0 31px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  cursor: pointer;
  outline: none;
  text-overflow: ellipsis;
  transition: border-color 0.2s var(--ease), background 0.2s var(--ease);
}
.filter-select__input:hover,
.filter-select__input:focus {
  border-color: var(--brand-tint);
  background: var(--surface);
}
.filter-select__chevron {
  position: absolute;
  right: 10px;
  pointer-events: none;
  color: var(--ink-3);
}
.filters__result {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.filters__reset {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--brand);
}
.filters__reset:hover {
  text-decoration: underline;
}

@media (max-width: 620px) {
  .filters {
    padding: 16px 16px 12px;
  }
  .filters__tools {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .filter-select {
    min-width: 0;
  }
  .filter-select__input {
    width: 100%;
    max-width: none;
  }
}
</style>
