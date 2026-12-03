<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import {
  projectProgressFilterOptions,
  projectSortOptions,
  projectStatusFilterOptions,
} from '@/config/projects'
import type {
  ProjectProgressFilter,
  ProjectSort,
  ProjectStatusFilter,
} from '@/types'

defineProps<{
  status: ProjectStatusFilter
  progress: ProjectProgressFilter
  sort: ProjectSort
  keyword: string
  counts: Record<ProjectStatusFilter, number>
  resultCount: number
  totalCount: number
  hasActiveFilters: boolean
}>()

const emit = defineEmits<{
  'update:status': [value: ProjectStatusFilter]
  'update:progress': [value: ProjectProgressFilter]
  'update:sort': [value: ProjectSort]
  'update:keyword': [value: string]
  reset: []
}>()

function onProgressChange(event: Event) {
  emit('update:progress', (event.target as HTMLSelectElement).value as ProjectProgressFilter)
}
function onSortChange(event: Event) {
  emit('update:sort', (event.target as HTMLSelectElement).value as ProjectSort)
}
function onKeywordInput(event: Event) {
  emit('update:keyword', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="filters">
    <div class="filters__row">
      <div class="filters__tabs" role="group" aria-label="按状态筛选">
        <button
          v-for="option in projectStatusFilterOptions"
          :key="option.value"
          type="button"
          class="filter-tab"
          :class="{ 'is-active': status === option.value }"
          :aria-pressed="status === option.value"
          @click="emit('update:status', option.value)"
        >
          {{ option.label }}
          <span class="filter-tab__count">{{ counts[option.value] }}</span>
        </button>
      </div>

      <div class="filters__tools">
        <div class="filter-select">
          <label class="sr-only" for="project-progress-filter">按进度筛选</label>
          <select
            id="project-progress-filter"
            class="filter-select__input"
            :value="progress"
            @change="onProgressChange"
          >
            <option v-for="option in projectProgressFilterOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <AppIcon name="chevron-down" :size="13" class="filter-select__chevron" />
        </div>

        <div class="filter-select">
          <label class="sr-only" for="project-sort">排序方式</label>
          <select
            id="project-sort"
            class="filter-select__input"
            :value="sort"
            @change="onSortChange"
          >
            <option v-for="option in projectSortOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <AppIcon name="chevron-down" :size="13" class="filter-select__chevron" />
        </div>

        <div class="filter-search">
          <label class="sr-only" for="project-search">搜索项目名称或描述</label>
          <AppIcon name="search" :size="16" class="filter-search__icon" />
          <input
            id="project-search"
            class="filter-search__input"
            type="search"
            :value="keyword"
            placeholder="搜索项目名称或描述"
            autocomplete="off"
            @input="onKeywordInput"
          />
        </div>
      </div>
    </div>

    <div class="filters__result">
      <span>显示 {{ resultCount }} / {{ totalCount }} 个项目</span>
      <button v-if="hasActiveFilters" type="button" class="filters__reset" @click="emit('reset')">
        清除筛选
      </button>
    </div>
  </div>
</template>

<style scoped>
.filters {
  padding: 20px 24px 14px;
  border-bottom: 1px solid var(--line);
}
.filters__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.filters__tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.filter-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 13px;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  white-space: nowrap;
  transition: background 0.2s var(--ease), color 0.2s var(--ease),
    box-shadow 0.2s var(--ease);
}
.filter-tab:hover {
  color: var(--brand);
}
.filter-tab.is-active {
  background: var(--surface);
  color: var(--brand-deep);
  box-shadow: 0 2px 8px rgba(31, 58, 120, 0.08);
}
.filter-tab__count {
  font-family: var(--font-latin);
  font-size: 10.5px;
  font-weight: 800;
  color: var(--ink-4);
}
.filter-tab.is-active .filter-tab__count {
  color: var(--brand);
}
.filters__tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.filter-select {
  position: relative;
  display: flex;
  align-items: center;
}
.filter-select__input {
  appearance: none;
  height: 38px;
  padding: 0 32px 0 13px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  cursor: pointer;
  outline: none;
  transition: border-color 0.2s var(--ease), background 0.2s var(--ease);
}
.filter-select__input:hover,
.filter-select__input:focus {
  border-color: var(--brand-tint);
  background: var(--surface);
}
.filter-select__chevron {
  position: absolute;
  right: 11px;
  pointer-events: none;
  color: var(--ink-3);
}
.filter-search {
  position: relative;
  display: flex;
  align-items: center;
  width: 210px;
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

@media (max-width: 1100px) {
  .filters__row {
    align-items: stretch;
  }
  .filters__tools {
    flex: 1;
  }
  .filter-search {
    flex: 1;
    width: auto;
    min-width: 170px;
  }
}
@media (max-width: 620px) {
  .filters {
    padding: 16px 16px 12px;
  }
  .filters__row {
    flex-direction: column;
  }
  /* Five status tabs: wrap into two fully visible rows instead of clipping
     the last one behind a horizontal scroll. */
  .filters__tabs {
    width: 100%;
    flex-wrap: wrap;
    overflow-x: visible;
  }
  .filter-tab {
    flex: 1 1 auto;
    justify-content: center;
    padding: 0 10px;
  }
  .filters__tools {
    width: 100%;
  }
  /* Two selects share the first row; the search input gets its own full row
     so it stays usable instead of collapsing to an icon-sized sliver. */
  .filter-select {
    flex: 1 1 0;
    min-width: 0;
  }
  .filter-select__input {
    width: 100%;
  }
  .filter-search {
    flex: 1 1 100%;
    width: 100%;
    min-width: 0;
  }
}
</style>
