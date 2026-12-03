<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import {
  categoryOptions,
  priorityOptions,
  statusOptions,
} from '@/config/tasks'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import { todayISO } from '@/utils/date'
import type { Priority, Task, TaskCategory, TaskInput, TaskStatus } from '@/types'

const props = withDefaults(
  defineProps<{
    open: boolean
    taskId: string | null
    /** Phase 3: when opened from a project detail page, new tasks are linked
     *  to this project. Null for all global quick-add entry points. */
    projectId?: string | null
  }>(),
  { projectId: null },
)

const emit = defineEmits<{ close: [] }>()

const ui = useUiStore()
const workspace = useWorkspaceStore()

interface FormState {
  title: string
  description: string
  category: TaskCategory
  priority: Priority
  status: TaskStatus
  /** Empty string maps to `null` in the stored task. */
  dueDate: string
}

function defaults(): FormState {
  return {
    title: '',
    description: '',
    category: 'work',
    priority: 'medium',
    status: 'todo',
    dueDate: todayISO(),
  }
}

function fromTask(task: Task): FormState {
  return {
    title: task.title,
    description: task.description,
    category: task.category,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate ?? '',
  }
}

const form = reactive<FormState>(defaults())
const error = ref('')
const titleInput = ref<HTMLInputElement | null>(null)
const isEdit = computed(() => props.taskId !== null)
const isProjectTask = computed(() => !isEdit.value && props.projectId !== null)
const { submitting, begin, end } = useSubmitGuard()

watch(
  () => [props.open, props.taskId] as const,
  async ([open, id]) => {
    if (!open) return
    end()
    error.value = ''
    const existing = id ? workspace.getTaskById(id) : undefined
    Object.assign(form, existing ? fromTask(existing) : defaults())
    await nextTick()
    titleInput.value?.focus()
  },
  { immediate: true },
)

function close() {
  emit('close')
}

function submit() {
  const title = form.title.trim()
  if (!title) {
    error.value = '请填写任务标题'
    titleInput.value?.focus()
    return
  }
  error.value = ''

  const input: TaskInput = {
    title,
    description: form.description,
    category: form.category,
    priority: form.priority,
    status: form.status,
    dueDate: form.dueDate || null,
    // Edit mode never submits this field, so mergeTask preserves the existing
    // link even when a linked task is edited from the global tasks page.
    ...(isEdit.value ? {} : { projectId: props.projectId ?? null }),
  }

  if (!begin()) return
  let succeeded = false
  try {
    if (isEdit.value && props.taskId) {
      if (!workspace.updateTask(props.taskId, input)) {
        ui.notify('保存失败，任务可能已被删除', 'error')
        return
      }
      ui.notify('任务已更新')
    } else {
      if (!workspace.addTask(input)) {
        ui.notify('创建失败，请检查任务标题', 'error')
        return
      }
      ui.notify('任务已创建')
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
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
        <div class="modal__head">
          <div>
            <div class="eyebrow modal__eyebrow">
              <span class="rule-accent"></span>&nbsp; {{ isEdit ? 'EDIT / TASK' : isProjectTask ? 'PROJECT / NEW TASK' : 'QUICK ADD / TASK' }}
            </div>
            <h2 id="task-form-title" class="modal__title">{{ isEdit ? '编辑任务' : isProjectTask ? '新建项目任务' : '新建任务' }}</h2>
          </div>
          <button class="modal__close" aria-label="关闭" type="button" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <form class="modal__body" @submit.prevent="submit">
          <div>
            <label class="field-label" for="task-title">任务标题 <span class="req">*</span></label>
            <input
              id="task-title"
              ref="titleInput"
              v-model="form.title"
              class="field"
              :class="{ 'is-invalid': !!error }"
              type="text"
              maxlength="60"
              placeholder="例如：整理下周的产品评审材料"
              :aria-invalid="!!error"
              @input="error = ''"
            />
            <span v-if="error" class="field-error">{{ error }}</span>
          </div>

          <div>
            <label class="field-label" for="task-description">任务描述 <span class="optional">选填</span></label>
            <textarea
              id="task-description"
              v-model="form.description"
              class="field"
              rows="3"
              maxlength="500"
              placeholder="补充一点上下文，方便之后回想起来……"
            ></textarea>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="task-category">所属分类</label>
              <select id="task-category" v-model="form.category" class="field">
                <option v-for="option in categoryOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
            <div>
              <label class="field-label" for="task-priority">优先级</label>
              <select id="task-priority" v-model="form.priority" class="field">
                <option v-for="option in priorityOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="task-due">截止日期 <span class="optional">选填</span></label>
              <input id="task-due" v-model="form.dueDate" class="field" type="date" />
            </div>
            <div>
              <label class="field-label" for="task-status">当前状态</label>
              <select id="task-status" v-model="form.status" class="field">
                <option v-for="option in statusOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
          </div>

          <p class="modal__note">
            {{ isEdit ? '保存后会立即更新任务列表与首页统计。' : isProjectTask ? '这条任务会关联到当前项目，并立即计入项目进度。' : '新任务会保存到本地，并同步更新首页的数据概览与今日重点。' }}
          </p>

          <div class="modal__footer">
            <button type="button" class="btn btn--quiet" @click="close">取消</button>
            <button type="submit" class="btn btn--primary" :disabled="submitting">
              <AppIcon name="check" :size="15" />
              {{ isEdit ? '保存修改' : '创建任务' }}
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
  width: min(100%, 520px);
  margin: auto;
  background: var(--surface);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  padding: 28px 30px 26px;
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
  padding-bottom: 20px;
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
.modal__close {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  color: var(--ink-3);
}
.modal__close:hover {
  background: var(--paper-deep);
  color: var(--ink);
}
.modal__body {
  padding-top: 22px;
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
  .modal {
    padding: 24px 20px 20px;
    border-radius: 20px;
  }
  .modal__row {
    gap: 12px;
  }
}
</style>
