<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import {
  IDEA_CONTENT_MAX,
  IDEA_TAGS_MAX,
  IDEA_TAG_MAX_LENGTH,
  IDEA_TITLE_MAX,
  UNCATEGORIZED_IDEA_LABEL,
} from '@/config/ideas'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import type { IdeaInput } from '@/types'

const props = defineProps<{
  open: boolean
  /** null = create mode; an idea id = edit mode. */
  ideaId: string | null
}>()

const emit = defineEmits<{
  close: []
  saved: [id: string]
}>()

const ui = useUiStore()
const workspace = useWorkspaceStore()

interface FormState {
  title: string
  content: string
  categoryId: string
  projectId: string
  tags: string[]
  isFavorite: boolean
}

function defaults(): FormState {
  return { title: '', content: '', categoryId: '', projectId: '', tags: [], isFavorite: false }
}

const form = reactive<FormState>(defaults())
const error = ref('')
const tagDraft = ref('')
const titleInput = ref<HTMLInputElement | null>(null)
const isEdit = computed(() => props.ideaId !== null)
const { submitting, begin, end } = useSubmitGuard()

watch(
  () => [props.open, props.ideaId] as const,
  async ([open, id]) => {
    if (!open) return
    end()
    error.value = ''
    tagDraft.value = ''
    const existing = id ? workspace.getIdeaById(id) : undefined
    Object.assign(
      form,
      existing
        ? {
            title: existing.title,
            content: existing.content,
            categoryId: existing.categoryId ?? '',
            projectId: existing.projectId ?? '',
            tags: [...existing.tags],
            isFavorite: existing.isFavorite,
          }
        : defaults(),
    )
    await nextTick()
    titleInput.value?.focus()
  },
  { immediate: true },
)

function close() {
  emit('close')
}

function commitTag() {
  const value = tagDraft.value.trim().slice(0, IDEA_TAG_MAX_LENGTH)
  tagDraft.value = ''
  if (!value) return
  if (form.tags.length >= IDEA_TAGS_MAX) {
    error.value = `最多添加 ${IDEA_TAGS_MAX} 个标签`
    return
  }
  if (form.tags.some((tag) => tag.toLocaleLowerCase() === value.toLocaleLowerCase())) return
  form.tags.push(value)
  error.value = ''
}

function onTagKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault()
    commitTag()
  } else if (event.key === 'Backspace' && !tagDraft.value && form.tags.length) {
    form.tags.pop()
  }
}

function submit() {
  const title = form.title.trim()
  const content = form.content.trim()
  if (!title) {
    error.value = '请填写灵感标题'
    titleInput.value?.focus()
    return
  }
  if (!content) {
    error.value = '请填写灵感内容'
    return
  }
  error.value = ''
  if (!begin()) return
  let succeeded = false
  try {
    commitTag()

    const input: IdeaInput = {
      title,
      content,
      categoryId: form.categoryId || null,
      projectId: form.projectId || null,
      tags: [...form.tags],
      isFavorite: form.isFavorite,
    }

    if (isEdit.value && props.ideaId) {
      if (!workspace.updateIdea(props.ideaId, input)) {
        ui.notify('保存失败，灵感可能已被删除', 'error')
        return
      }
      ui.notify('灵感已更新')
      emit('saved', props.ideaId)
    } else {
      const created = workspace.createIdea(input)
      if (!created) {
        ui.notify('创建失败，请检查标题和内容', 'error')
        return
      }
      ui.notify('灵感已记录')
      emit('saved', created.id)
    }
    succeeded = true
    close()
  } finally {
    if (!succeeded) end()
  }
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
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="idea-form-title">
        <div class="modal__head">
          <div>
            <div class="eyebrow modal__eyebrow">
              <span class="rule-accent"></span>&nbsp; {{ isEdit ? 'EDIT / IDEA' : 'QUICK CAPTURE / IDEA' }}
            </div>
            <h2 id="idea-form-title" class="modal__title">{{ isEdit ? '编辑灵感' : '新建灵感' }}</h2>
            <p class="modal__sub">先记下想法，之后再决定要不要转成任务。</p>
          </div>
          <button class="modal__close" aria-label="关闭" type="button" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <form class="modal__body" @submit.prevent="submit">
          <div>
            <label class="field-label" for="idea-title">灵感标题 <span class="req">*</span></label>
            <input
              id="idea-title"
              ref="titleInput"
              v-model="form.title"
              class="field"
              :class="{ 'is-invalid': !!error && error.includes('标题') }"
              type="text"
              :maxlength="IDEA_TITLE_MAX"
              placeholder="例如：把每周复盘做成一封写给自己的信"
              autocomplete="off"
              @input="error = ''"
            />
          </div>

          <div>
            <label class="field-label" for="idea-content">灵感内容 <span class="req">*</span></label>
            <textarea
              id="idea-content"
              v-model="form.content"
              class="field idea-form__content"
              :class="{ 'is-invalid': !!error && error.includes('内容') }"
              rows="5"
              :maxlength="IDEA_CONTENT_MAX"
              placeholder="把此刻想到的写下来，不用整理得很完整……"
              @input="error = ''"
            ></textarea>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="idea-category">所属分类 <span class="optional">选填</span></label>
              <select id="idea-category" v-model="form.categoryId" class="field">
                <option value="">{{ UNCATEGORIZED_IDEA_LABEL }}</option>
                <option
                  v-for="category in workspace.ideaCategories"
                  :key="category.id"
                  :value="category.id"
                >
                  {{ category.name }}
                </option>
              </select>
            </div>
            <div>
              <label class="field-label" for="idea-project">关联项目 <span class="optional">选填</span></label>
              <select id="idea-project" v-model="form.projectId" class="field">
                <option value="">不关联项目</option>
                <option v-for="project in workspace.projects" :key="project.id" :value="project.id">
                  {{ project.name }}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label class="field-label" for="idea-tag-input">标签 <span class="optional">选填 · 回车添加</span></label>
            <div class="tag-input">
              <span v-for="(tag, index) in form.tags" :key="`${tag}-${index}`" class="tag-chip">
                {{ tag }}
                <button type="button" :aria-label="`移除标签 ${tag}`" @click="form.tags.splice(index, 1)">
                  <AppIcon name="close" :size="11" />
                </button>
              </span>
              <input
                id="idea-tag-input"
                v-model="tagDraft"
                class="tag-input__field"
                type="text"
                :maxlength="IDEA_TAG_MAX_LENGTH"
                placeholder="输入标签后按 Enter"
                autocomplete="off"
                @keydown="onTagKeydown"
                @blur="commitTag"
              />
            </div>
          </div>

          <label class="fav-check" for="idea-favorite">
            <input id="idea-favorite" v-model="form.isFavorite" type="checkbox" />
            <AppIcon name="star" :size="15" />
            <span>加入我的收藏</span>
          </label>

          <span v-if="error" class="field-error">{{ error }}</span>

          <p class="modal__note">
            灵感保存在本机浏览器，刷新不会丢失。之后可以随时用「转为任务」创建一条真实任务。
          </p>

          <div class="modal__footer">
            <button type="button" class="btn btn--quiet" @click="close">取消</button>
            <button type="submit" class="btn btn--primary" :disabled="submitting">
              <AppIcon name="check" :size="15" />
              {{ isEdit ? '保存修改' : '记录灵感' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(20, 38, 78, 0.34);
  overflow-y: auto;
}
.modal {
  width: min(100%, 560px);
  margin: auto;
  background: var(--surface);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  padding: 26px 30px 24px;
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
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.modal__sub {
  margin-top: 6px;
  font-size: 11.5px;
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
.modal__body {
  padding-top: 20px;
  display: grid;
  gap: 16px;
}
.modal__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.modal__row > div {
  min-width: 0;
}
.req {
  color: var(--coral);
}
.optional {
  margin-left: 5px;
  font-size: 10px;
  font-weight: 600;
  color: var(--ink-4);
}
.idea-form__content {
  min-height: 118px;
}
.tag-input {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 44px;
  padding: 7px 10px;
  background: var(--surface-alt);
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
}
.tag-input:focus-within {
  border-color: var(--brand);
  background: var(--surface);
  box-shadow: 0 0 0 3px rgba(59, 108, 246, 0.1);
}
.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 6px 0 9px;
  border-radius: 7px;
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: 11px;
  font-weight: 700;
}
.tag-chip button {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 5px;
  color: var(--brand-deep);
}
.tag-chip button:hover {
  background: var(--brand-tint);
}
.tag-input__field {
  flex: 1;
  min-width: 130px;
  height: 26px;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 12.5px;
}
.tag-input__field::placeholder {
  color: var(--ink-4);
}
.fav-check {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  width: fit-content;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  cursor: pointer;
}
.fav-check input {
  width: 16px;
  height: 16px;
  accent-color: var(--brand);
  cursor: pointer;
}
.fav-check svg {
  color: var(--amber-deep);
}
.modal__note {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--brand-deep);
  background: var(--brand-soft);
  border-radius: var(--r-sm);
  padding: 11px 13px;
}
.modal__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

@media (max-width: 520px) {
  .modal-backdrop {
    padding: 16px;
    align-items: end;
  }
  /* Keep the submit button on screen: head fixed, body scrolls, footer sticky. */
  .modal {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: calc(100dvh - 24px);
    padding: 0;
    border-radius: 20px;
    overflow: hidden;
  }
  .modal__head {
    flex-shrink: 0;
    padding: 20px 18px 14px;
  }
  .modal__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px 18px 12px;
    gap: 14px;
  }
  .modal__row {
    gap: 12px;
  }
  .modal__footer {
    position: sticky;
    bottom: 0;
    z-index: 1;
    margin: 0 -18px -12px;
    padding: 12px 18px;
    background: var(--surface);
    border-top: 1px solid var(--line);
  }
}
</style>
