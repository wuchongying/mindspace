<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import {
  categoryOptions,
  priorityOptions,
  statusOptions,
} from '@/config/tasks'
import { todayISO } from '@/utils/date'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import type { Priority, TaskCategory, TaskInput, TaskStatus } from '@/types'

/** Turns an idea into a REAL task. The form only collects a TaskInput and
 *  hands it to `workspace.convertIdeaToTask()`, which internally calls the
 *  existing `addTask()` action — same validation, same model, same store. */
const props = defineProps<{
  open: boolean
  ideaId: string | null
  /** true only when the user explicitly chose "重新转化" on a converted idea. */
  force: boolean
}>()

const emit = defineEmits<{
  close: []
  converted: [taskId: string]
}>()

const ui = useUiStore()
const workspace = useWorkspaceStore()

interface FormState {
  title: string
  description: string
  category: TaskCategory
  priority: Priority
  status: TaskStatus
  dueDate: string
  projectId: string
}

const IDEA_CATEGORY_TO_TASK: Record<string, TaskCategory> = {
  'ic-work': 'work',
  'ic-product': 'work',
  'ic-design': 'work',
  'ic-study': 'study',
  'ic-life': 'life',
  'ic-other': 'other',
}

const form = reactive<FormState>({
  title: '',
  description: '',
  category: 'work',
  priority: 'medium',
  status: 'todo',
  dueDate: '',
  projectId: '',
})
const error = ref('')
const titleInput = ref<HTMLInputElement | null>(null)
const { submitting, begin, end } = useSubmitGuard()

const idea = computed(() =>
  props.ideaId ? workspace.getIdeaById(props.ideaId) : undefined,
)

watch(
  () => [props.open, props.ideaId] as const,
  async ([open, id]) => {
    if (!open) return
    end()
    error.value = ''
    const source = id ? workspace.getIdeaById(id) : undefined
    Object.assign(form, {
      // Rule 2: prefill the idea's title and content.
      title: source?.title ?? '',
      description: (source?.content ?? '').slice(0, 500),
      category: source?.categoryId
        ? (IDEA_CATEGORY_TO_TASK[source.categoryId] ?? 'work')
        : 'work',
      priority: 'medium' as Priority,
      status: 'todo' as TaskStatus,
      dueDate: todayISO(),
      // Rule 3: the linked project is prefilled but stays editable.
      projectId: source?.projectId ?? '',
    })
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
  if (!props.ideaId || !idea.value) {
    ui.notify('灵感已不存在，无法转化', 'error')
    close()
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
    projectId: form.projectId || null,
  }

  if (!begin()) return
  let succeeded = false
  try {
    const result = workspace.convertIdeaToTask(props.ideaId, input, props.force)
    if (!result) {
      ui.notify('转化失败：这条灵感已经转化过，或任务标题无效', 'error')
      return
    }
    ui.notify(
      result.replaced ? '已重新转化为一条新任务，原任务保留' : '灵感已转化为任务，灵感本身已保留',
    )
    emit('converted', result.task.id)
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
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="convert-title">
        <div class="modal__head">
          <div>
            <div class="eyebrow modal__eyebrow">
              <span class="rule-accent"></span>&nbsp; {{ force ? 'RE-CONVERT / IDEA → TASK' : 'CONVERT / IDEA → TASK' }}
            </div>
            <h2 id="convert-title" class="modal__title">{{ force ? '重新转化为任务' : '转为任务' }}</h2>
            <p class="modal__sub">灵感标题与内容已自动带入，可以补充任务信息后再创建。</p>
          </div>
          <button class="modal__close" aria-label="关闭" type="button" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <form class="modal__body" @submit.prevent="submit">
          <p class="convert-note" :class="{ 'convert-note--warn': force }">
            <AppIcon :name="force ? 'alert' : 'spark'" :size="15" />
            <span v-if="!force">
              将创建一条真实任务，并标记为「已转化」。原灵感会完整保留，不会被删除或覆盖。
            </span>
            <span v-else>
              这是明确的重新转化：会新建一条任务并更新灵感指向的任务 ID。原任务、原灵感都会保留，不会删除任何内容。
            </span>
          </p>

          <div>
            <label class="field-label" for="convert-task-title">任务标题 <span class="req">*</span></label>
            <input
              id="convert-task-title"
              ref="titleInput"
              v-model="form.title"
              class="field"
              :class="{ 'is-invalid': !!error }"
              type="text"
              maxlength="60"
              placeholder="任务标题"
              autocomplete="off"
              @input="error = ''"
            />
            <span v-if="error" class="field-error">{{ error }}</span>
          </div>

          <div>
            <label class="field-label" for="convert-task-description">任务描述 <span class="optional">可补充</span></label>
            <textarea
              id="convert-task-description"
              v-model="form.description"
              class="field convert__description"
              rows="4"
              maxlength="500"
              placeholder="补充上下文、验收标准或执行步骤……"
            ></textarea>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="convert-task-priority">优先级</label>
              <select id="convert-task-priority" v-model="form.priority" class="field">
                <option v-for="option in priorityOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
            <div>
              <label class="field-label" for="convert-task-due">截止日期 <span class="optional">选填</span></label>
              <input id="convert-task-due" v-model="form.dueDate" class="field" type="date" />
            </div>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="convert-task-category">任务分类</label>
              <select id="convert-task-category" v-model="form.category" class="field">
                <option v-for="option in categoryOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
            <div>
              <label class="field-label" for="convert-task-project">关联项目 <span class="optional">选填</span></label>
              <select id="convert-task-project" v-model="form.projectId" class="field">
                <option value="">不关联项目</option>
                <option v-for="project in workspace.projects" :key="project.id" :value="project.id">
                  {{ project.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="convert-task-status">当前状态</label>
              <select id="convert-task-status" v-model="form.status" class="field">
                <option v-for="option in statusOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
            <div class="convert__source">
              <span class="field-label">来源灵感</span>
              <span class="convert__source-value">{{ idea?.title ?? '—' }}</span>
            </div>
          </div>

          <div class="modal__footer">
            <button type="button" class="btn btn--quiet" @click="close">取消</button>
            <button type="submit" class="btn btn--primary" :disabled="submitting">
              <AppIcon name="tasks" :size="15" />
              {{ force ? '创建并重新关联' : '创建任务' }}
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
  z-index: 92;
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
  gap: 15px;
}
.convert-note {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 13px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: 11.5px;
  line-height: 1.65;
  font-weight: 600;
}
.convert-note svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.convert-note--warn {
  background: var(--amber-soft);
  color: var(--amber-deep);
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
.convert__description {
  min-height: 96px;
}
.convert__source {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 0 12px;
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.convert__source .field-label {
  margin-bottom: 3px;
}
.convert__source-value {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  /* Same sticky-footer pattern as the idea form: submit stays on screen. */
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
