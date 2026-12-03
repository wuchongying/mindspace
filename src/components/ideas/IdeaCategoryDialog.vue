<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import {
  IDEA_CATEGORIES_MAX,
  IDEA_CATEGORY_NAME_MAX,
  UNCATEGORIZED_IDEA_LABEL,
} from '@/config/ideas'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const ui = useUiStore()
const workspace = useWorkspaceStore()

const newName = ref('')
const error = ref('')
const editingId = ref<string | null>(null)
const editingName = ref('')
const deletingId = ref<string | null>(null)
const nameInput = ref<HTMLInputElement | null>(null)

const counts = computed(() => {
  const map: Record<string, number> = { uncategorized: 0 }
  for (const idea of workspace.ideas) {
    const key = idea.categoryId ?? 'uncategorized'
    map[key] = (map[key] ?? 0) + 1
  }
  return map
})

const deletingName = computed(() =>
  deletingId.value ? (workspace.getIdeaCategoryById(deletingId.value)?.name ?? '') : '',
)
const deletingCount = computed(() =>
  deletingId.value ? (counts.value[deletingId.value] ?? 0) : 0,
)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    newName.value = ''
    error.value = ''
    editingId.value = null
    editingName.value = ''
    deletingId.value = null
    await nextTick()
    nameInput.value?.focus()
  },
)

function close() {
  emit('close')
}

function create() {
  const name = newName.value.trim()
  error.value = ''
  if (!name) {
    error.value = '请填写分类名称'
    return
  }
  if (name.length > IDEA_CATEGORY_NAME_MAX) {
    error.value = `分类名称不能超过 ${IDEA_CATEGORY_NAME_MAX} 个字符`
    return
  }
  if (workspace.ideaCategories.length >= IDEA_CATEGORIES_MAX) {
    error.value = `最多创建 ${IDEA_CATEGORIES_MAX} 个分类`
    return
  }
  const created = workspace.addIdeaCategory(name)
  if (!created) {
    error.value = '已有同名分类，请换一个名称'
    return
  }
  newName.value = ''
  ui.notify(`分类「${created.name}」已创建`)
  nameInput.value?.focus()
}

function startEdit(id: string, name: string) {
  editingId.value = id
  editingName.value = name
  error.value = ''
  deletingId.value = null
}

function cancelEdit() {
  editingId.value = null
  editingName.value = ''
}

function saveEdit(id: string) {
  const name = editingName.value.trim()
  if (!name) {
    error.value = '分类名称不能为空'
    return
  }
  if (!workspace.renameIdeaCategory(id, name)) {
    error.value = `名称无效或与其他分类重复（最多 ${IDEA_CATEGORY_NAME_MAX} 个字符）`
    return
  }
  error.value = ''
  cancelEdit()
  ui.notify('分类名称已更新')
}

function requestDelete(id: string) {
  deletingId.value = id
  cancelEdit()
}

function confirmDelete() {
  if (!deletingId.value) return
  const id = deletingId.value
  deletingId.value = null
  if (!workspace.deleteIdeaCategory(id)) {
    ui.notify('删除失败，默认分类不可删除', 'error')
    return
  }
  ui.notify('分类已删除，原分类下的灵感已调整为未分类')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) {
    if (deletingId.value) deletingId.value = null
    else close()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="modal-backdrop" @click.self="close">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="idea-category-title">
        <div class="modal__head">
          <div>
            <div class="eyebrow modal__eyebrow">
              <span class="rule-accent"></span>&nbsp; MANAGE / IDEA CATEGORIES
            </div>
            <h2 id="idea-category-title" class="modal__title">管理灵感分类</h2>
            <p class="modal__sub">
              预设分类不可删除；删除自定义分类时，灵感会保留并变为「{{ UNCATEGORIZED_IDEA_LABEL }}」。
            </p>
          </div>
          <button class="modal__close" aria-label="关闭" type="button" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <div class="cat-create">
          <label class="sr-only" for="new-idea-category-name">新分类名称</label>
          <input
            id="new-idea-category-name"
            ref="nameInput"
            v-model="newName"
            class="field"
            :class="{ 'is-invalid': !!error }"
            type="text"
            :maxlength="IDEA_CATEGORY_NAME_MAX"
            placeholder="输入新分类名称"
            autocomplete="off"
            @input="error = ''"
            @keydown.enter.prevent="create"
          />
          <button class="btn btn--primary" type="button" @click="create">
            <AppIcon name="plus" :size="15" />
            新增分类
          </button>
        </div>
        <span v-if="error" class="field-error cat-error">{{ error }}</span>

        <div class="cat-list">
          <div v-for="category in workspace.ideaCategories" :key="category.id" class="cat-row">
            <span class="icon-tile icon-tile--sky cat-row__icon">
              <AppIcon name="folder" :size="15" />
            </span>

            <template v-if="editingId === category.id">
              <input
                v-model="editingName"
                class="field cat-row__edit"
                type="text"
                :maxlength="IDEA_CATEGORY_NAME_MAX"
                :aria-label="`重命名「${category.name}」`"
                @keydown.enter.prevent="saveEdit(category.id)"
                @keydown.esc.prevent="cancelEdit"
              />
              <button class="btn btn--quiet btn--xs" type="button" @click="cancelEdit">取消</button>
              <button class="btn btn--primary btn--xs" type="button" @click="saveEdit(category.id)">保存</button>
            </template>

            <template v-else>
              <div class="cat-row__info">
                <span class="cat-row__name">{{ category.name }}</span>
                <span v-if="category.isDefault" class="cat-row__default">预设</span>
              </div>
              <span class="cat-row__count">{{ counts[category.id] ?? 0 }} 条</span>
              <div class="cat-row__actions">
                <button
                  class="icon-btn"
                  type="button"
                  :aria-label="`重命名「${category.name}」`"
                  title="重命名"
                  @click="startEdit(category.id, category.name)"
                >
                  <AppIcon name="edit" :size="14" />
                </button>
                <button
                  v-if="!category.isDefault"
                  class="icon-btn icon-btn--danger"
                  type="button"
                  :aria-label="`删除「${category.name}」`"
                  title="删除分类"
                  @click="requestDelete(category.id)"
                >
                  <AppIcon name="trash" :size="14" />
                </button>
                <span v-else class="cat-row__lock" title="预设分类不可删除">
                  <AppIcon name="check" :size="14" />
                </span>
              </div>
            </template>
          </div>

          <div v-if="(counts.uncategorized ?? 0) > 0" class="cat-row cat-row--muted">
            <span class="icon-tile icon-tile--amber cat-row__icon">
              <AppIcon name="inbox" :size="15" />
            </span>
            <div class="cat-row__info">
              <span class="cat-row__name">{{ UNCATEGORIZED_IDEA_LABEL }}</span>
            </div>
            <span class="cat-row__count">{{ counts.uncategorized }} 条</span>
            <div class="cat-row__actions"></div>
          </div>
        </div>

        <!-- Inline delete confirmation, so the dialog never stacks two modals. -->
        <div v-if="deletingId" class="cat-confirm">
          <span class="icon-tile icon-tile--coral"><AppIcon name="trash" :size="16" /></span>
          <p>
            删除分类「<strong>{{ deletingName }}</strong>」？
            <template v-if="deletingCount">
              该分类下的 {{ deletingCount }} 条灵感会保留，并调整为「{{ UNCATEGORIZED_IDEA_LABEL }}」。
            </template>
            <template v-else>该分类下暂时没有灵感。</template>
          </p>
          <div class="cat-confirm__actions">
            <button class="btn btn--quiet btn--xs" type="button" @click="deletingId = null">取消</button>
            <button class="btn btn--danger btn--xs" type="button" @click="confirmDelete">确认删除</button>
          </div>
        </div>

        <div class="modal__footer">
          <span class="cat-total">共 {{ workspace.ideaCategories.length }} / {{ IDEA_CATEGORIES_MAX }} 个分类</span>
          <button class="btn btn--quiet" type="button" @click="close">完成</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 93;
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
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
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
  font-size: 11.5px;
  line-height: 1.65;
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
.cat-create {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}
.cat-create .field {
  flex: 1;
  min-width: 0;
}
.cat-create .btn {
  flex-shrink: 0;
}
.cat-error {
  margin-top: 7px;
}
.cat-list {
  max-height: 300px;
  overflow-y: auto;
  margin-top: 16px;
  border: 1px solid var(--line-soft);
  border-radius: var(--r-md);
}
.cat-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line-soft);
}
.cat-row:last-child {
  border-bottom: 0;
}
.cat-row--muted {
  background: var(--surface-alt);
}
.cat-row__icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
}
.cat-row__icon :deep(svg) {
  width: 15px;
  height: 15px;
}
.cat-row__info {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1;
  min-width: 0;
}
.cat-row__name {
  font-size: 13px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cat-row__default {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--line);
  font-size: 10px;
  font-weight: 700;
  color: var(--ink-3);
}
.cat-row__count {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
  font-variant-numeric: tabular-nums;
}
.cat-row__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.cat-row__lock {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  color: var(--ink-4);
}
.cat-row__edit {
  flex: 1;
  min-width: 0;
  height: 34px;
  font-size: 12.5px;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--ink-3);
}
.icon-btn:hover {
  background: var(--brand-soft);
  color: var(--brand);
}
.icon-btn--danger:hover {
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.btn--xs {
  height: 32px;
  padding: 0 11px;
  font-size: 11.5px;
  flex-shrink: 0;
}
.cat-confirm {
  display: flex;
  align-items: center;
  gap: 11px;
  flex-wrap: wrap;
  margin-top: 16px;
  padding: 13px 14px;
  border: 1px solid var(--coral-soft);
  border-radius: var(--r-md);
  background: var(--coral-soft);
}
.cat-confirm .icon-tile {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  flex-shrink: 0;
}
.cat-confirm p {
  flex: 1;
  min-width: 160px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--coral-deep);
}
.cat-confirm__actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.modal__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.cat-total {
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
  .cat-create {
    flex-direction: column;
  }
  .cat-create .btn {
    width: 100%;
  }
  .cat-confirm__actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
