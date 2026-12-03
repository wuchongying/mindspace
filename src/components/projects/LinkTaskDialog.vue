<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { statusLabels, priorityShortLabels } from '@/config/tasks'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import type { Task } from '@/types'

const props = defineProps<{
  open: boolean
  projectId: string
  projectName: string
}>()

const emit = defineEmits<{ close: [] }>()

const ui = useUiStore()
const workspace = useWorkspaceStore()

const keyword = ref('')
const selected = ref<string[]>([])
const searchInput = ref<HTMLInputElement | null>(null)

/** Everything not already linked to THIS project. Tasks owned by another
 *  project are included — assigning them moves the single projectId. */
const candidates = computed<Task[]>(() =>
  workspace.tasks
    .filter((task) => task.projectId !== props.projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
)

const filtered = computed(() => {
  const query = keyword.value.trim().toLocaleLowerCase()
  if (!query) return candidates.value
  return candidates.value.filter(
    (task) =>
      task.title.toLocaleLowerCase().includes(query) ||
      task.description.toLocaleLowerCase().includes(query),
  )
})

const allSelected = computed(
  () => filtered.value.length > 0 && filtered.value.every((task) => selected.value.includes(task.id)),
)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    keyword.value = ''
    selected.value = []
    await nextTick()
    searchInput.value?.focus()
  },
)

function toggle(id: string) {
  const index = selected.value.indexOf(id)
  if (index >= 0) selected.value.splice(index, 1)
  else selected.value.push(id)
}

function toggleAll() {
  if (allSelected.value) selected.value = []
  else selected.value = filtered.value.map((task) => task.id)
}

function otherProjectName(task: Task): string | null {
  if (!task.projectId) return null
  return workspace.getProjectById(task.projectId)?.name ?? '其他项目'
}

function close() {
  emit('close')
}

function confirm() {
  if (!selected.value.length) return
  let changed = 0
  for (const id of selected.value) {
    if (workspace.assignTaskToProject(id, props.projectId)) changed += 1
  }
  close()
  ui.notify(changed ? `已关联 ${changed} 项任务到「${props.projectName}」` : '没有任务被关联', changed ? 'success' : 'error')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) close()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="modal-backdrop" @click.self="close">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="link-task-title">
        <div class="modal__head">
          <div>
            <div class="eyebrow modal__eyebrow">
              <span class="rule-accent"></span>&nbsp; LINK / EXISTING TASKS
            </div>
            <h2 id="link-task-title" class="modal__title">关联已有任务</h2>
            <p class="modal__sub">选择任务加入「{{ projectName }}」，项目进度会立即重新计算。</p>
          </div>
          <button class="modal__close" aria-label="关闭" type="button" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <div class="link__toolbar">
          <div class="filter-search">
            <label class="sr-only" for="link-task-search">搜索可关联任务</label>
            <AppIcon name="search" :size="16" class="filter-search__icon" />
            <input
              id="link-task-search"
              ref="searchInput"
              v-model="keyword"
              class="filter-search__input"
              type="search"
              placeholder="搜索任务标题或描述"
              autocomplete="off"
            />
          </div>
          <button
            v-if="filtered.length"
            type="button"
            class="link__select-all"
            @click="toggleAll"
          >
            {{ allSelected ? '取消全选' : '全选' }}
          </button>
        </div>

        <div v-if="filtered.length" class="link__list">
          <label v-for="task in filtered" :key="task.id" class="link__row" :class="{ 'is-selected': selected.includes(task.id) }">
            <input
              type="checkbox"
              class="link__checkbox"
              :checked="selected.includes(task.id)"
              @change="toggle(task.id)"
            />
            <span class="link__body">
              <span class="link__title">{{ task.title }}</span>
              <span class="link__meta">
                <span class="tag" :class="`tag--${task.priority}`">{{ priorityShortLabels[task.priority] }}</span>
                <span class="link__status">{{ statusLabels[task.status] }}</span>
                <template v-if="otherProjectName(task)">
                  <span class="link__sep">·</span>
                  <span class="link__from">原属 {{ otherProjectName(task) }}</span>
                </template>
              </span>
            </span>
          </label>
        </div>

        <div v-else class="link__empty">
          <span class="icon-tile icon-tile--sky"><AppIcon name="inbox" :size="20" /></span>
          <p>{{ keyword.trim() ? '没有匹配的任务' : '所有任务都已在这个项目里' }}</p>
          <span>{{ keyword.trim() ? '换个关键词试试。' : '可以先在上方「新建任务」里添加一条。' }}</span>
        </div>

        <div class="modal__footer">
          <span class="link__count">已选择 {{ selected.length }} 项</span>
          <button type="button" class="btn btn--quiet" @click="close">取消</button>
          <button type="button" class="btn btn--primary" :disabled="!selected.length" @click="confirm">
            <AppIcon name="link" :size="15" />
            确认关联
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 92;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(20, 38, 78, 0.34);
  overflow-y: auto;
}
.modal {
  width: min(100%, 540px);
  margin: auto;
  background: var(--surface);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  padding: 26px 28px 22px;
  transition: transform 0.24s var(--ease-pop), opacity 0.22s var(--ease);
}
.fade-enter-from .modal,
.fade-leave-to .modal {
  transform: translateY(14px) scale(0.96);
  opacity: 0;
}
.modal__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.modal__eyebrow {
  display: flex;
  align-items: center;
  color: var(--brand);
}
.modal__title {
  margin-top: 10px;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.modal__sub {
  margin-top: 7px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-3);
}
.modal__close {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  color: var(--ink-3);
  flex-shrink: 0;
}
.modal__close:hover {
  background: var(--paper-deep);
  color: var(--ink);
}
.link__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.filter-search {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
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
}
.filter-search__input:focus {
  border-color: var(--brand);
  background: var(--surface);
  box-shadow: 0 0 0 3px rgba(59, 108, 246, 0.08);
}
.link__select-all {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--brand);
}
.link__select-all:hover {
  text-decoration: underline;
}
.link__list {
  max-height: 320px;
  overflow-y: auto;
  margin: 4px -6px 0;
  padding: 0 6px;
}
.link__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 10px;
  border-bottom: 1px solid var(--line-soft);
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: background 0.2s var(--ease);
}
.link__row:hover {
  background: var(--surface-alt);
}
.link__row.is-selected {
  background: var(--brand-soft);
}
.link__checkbox {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  accent-color: var(--brand);
  cursor: pointer;
}
.link__body {
  flex: 1;
  min-width: 0;
}
.link__title {
  display: block;
  font-size: 13px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.link__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.link__meta .tag {
  height: 19px;
  padding: 0 8px;
  font-size: 10px;
}
.link__sep {
  color: var(--ink-4);
}
.link__from {
  color: var(--amber-deep);
}
.link__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 34px 12px 38px;
  text-align: center;
}
.link__empty .icon-tile {
  width: 44px;
  height: 44px;
  border-radius: 15px;
  margin-bottom: 4px;
}
.link__empty p {
  font-size: 13.5px;
  font-weight: 700;
}
.link__empty > span:last-child {
  font-size: 11.5px;
  color: var(--ink-3);
}
.modal__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.link__count {
  margin-right: auto;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}

@media (max-width: 520px) {
  .modal-backdrop {
    padding: 16px;
    align-items: end;
  }
  .modal {
    padding: 22px 18px 18px;
    border-radius: 20px;
  }
}
</style>
