<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useSubmitGuard } from '@/composables/useSubmitGuard'
import { projectStatusOptions } from '@/config/projects'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import { todayISO } from '@/utils/date'
import { clampProgress, isValidProjectName } from '@/utils/projectModel'
import type { Project, ProjectInput, ProjectStatus } from '@/types'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** null = create mode; a project id = edit mode. */
    projectId: string | null
    /** When true, linked tasks drive the progress and manual input is disabled. */
    hasLinkedTasks?: boolean
  }>(),
  { hasLinkedTasks: false },
)

const emit = defineEmits<{ close: [] }>()

const ui = useUiStore()
const workspace = useWorkspaceStore()

interface FormState {
  name: string
  description: string
  startDate: string
  endDate: string
  status: ProjectStatus
  /** Empty string maps to `null` (manual progress not set). */
  manualProgress: string
}

function defaults(): FormState {
  return {
    name: '',
    description: '',
    startDate: todayISO(),
    endDate: '',
    status: 'planning',
    manualProgress: '',
  }
}

function fromProject(project: Project): FormState {
  return {
    name: project.name,
    description: project.description,
    startDate: project.startDate ?? '',
    endDate: project.endDate ?? '',
    status: project.status,
    manualProgress: project.manualProgress === null ? '' : String(project.manualProgress),
  }
}

const form = reactive<FormState>(defaults())
const error = ref('')
const dateError = ref('')
const nameInput = ref<HTMLInputElement | null>(null)
const isEdit = computed(() => props.projectId !== null)
const { submitting, begin, end } = useSubmitGuard()

watch(
  () => [props.open, props.projectId] as const,
  async ([open, id]) => {
    if (!open) return
    end()
    error.value = ''
    dateError.value = ''
    const existing = id ? workspace.getProjectById(id) : undefined
    Object.assign(form, existing ? fromProject(existing) : defaults())
    await nextTick()
    nameInput.value?.focus()
  },
  { immediate: true },
)

function close() {
  emit('close')
}

function submit() {
  const name = form.name.trim()
  error.value = ''
  dateError.value = ''

  if (!isValidProjectName(name)) {
    error.value = name ? '项目名称不能超过 60 个字符' : '请填写项目名称'
    nameInput.value?.focus()
    return
  }
  if (form.startDate && form.endDate && form.endDate < form.startDate) {
    dateError.value = '结束日期不能早于开始日期'
    return
  }
  if (form.manualProgress !== '') {
    const value = Number(form.manualProgress)
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      error.value = '手动进度需要是 0 – 100 之间的数字'
      return
    }
  }

  const input: ProjectInput = {
    name,
    description: form.description,
    startDate: form.startDate || null,
    endDate: form.endDate || null,
    status: form.status,
    manualProgress:
      form.manualProgress === '' ? null : clampProgress(Number(form.manualProgress)),
  }

  if (!begin()) return
  let succeeded = false
  try {
    if (isEdit.value && props.projectId) {
      if (!workspace.updateProject(props.projectId, input)) {
        ui.notify('保存失败，项目可能已被删除', 'error')
        return
      }
      ui.notify('项目已更新')
    } else {
      if (!workspace.addProject(input)) {
        ui.notify('创建失败，请检查项目名称与日期', 'error')
        return
      }
      ui.notify('项目已创建')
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
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="project-form-title">
        <div class="modal__head">
          <div>
            <div class="eyebrow modal__eyebrow">
              <span class="rule-accent"></span>&nbsp; {{ isEdit ? 'EDIT / PROJECT' : 'NEW / PROJECT' }}
            </div>
            <h2 id="project-form-title" class="modal__title">{{ isEdit ? '编辑项目' : '新建项目' }}</h2>
          </div>
          <button class="modal__close" aria-label="关闭" type="button" @click="close">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <form class="modal__body" @submit.prevent="submit">
          <div>
            <label class="field-label" for="project-name">项目名称 <span class="req">*</span></label>
            <input
              id="project-name"
              ref="nameInput"
              v-model="form.name"
              class="field"
              :class="{ 'is-invalid': !!error && !form.name.trim() }"
              type="text"
              maxlength="60"
              placeholder="例如：个人知识库重构"
              :aria-invalid="!!error"
              @input="error = ''"
            />
            <span v-if="error" class="field-error">{{ error }}</span>
          </div>

          <div>
            <label class="field-label" for="project-description">项目描述 <span class="optional">选填</span></label>
            <textarea
              id="project-description"
              v-model="form.description"
              class="field"
              rows="3"
              maxlength="500"
              placeholder="这个项目想解决什么，简单记一句……"
            ></textarea>
          </div>

          <div class="modal__row">
            <div>
              <label class="field-label" for="project-start">开始日期 <span class="optional">选填</span></label>
              <input
                id="project-start"
                v-model="form.startDate"
                class="field"
                :class="{ 'is-invalid': !!dateError }"
                type="date"
                @input="dateError = ''"
              />
            </div>
            <div>
              <label class="field-label" for="project-end">结束日期 <span class="optional">选填</span></label>
              <input
                id="project-end"
                v-model="form.endDate"
                class="field"
                :class="{ 'is-invalid': !!dateError }"
                type="date"
                @input="dateError = ''"
              />
            </div>
          </div>
          <span v-if="dateError" class="field-error modal__date-error">{{ dateError }}</span>

          <div class="modal__row">
            <div>
              <label class="field-label" for="project-status">项目状态</label>
              <select id="project-status" v-model="form.status" class="field">
                <option v-for="option in projectStatusOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>
            <div>
              <label class="field-label" for="project-manual-progress">
                手动进度 <span class="optional">0–100</span>
              </label>
              <input
                id="project-manual-progress"
                v-model="form.manualProgress"
                class="field"
                type="number"
                min="0"
                max="100"
                step="1"
                placeholder="未设置"
                :disabled="hasLinkedTasks"
              />
            </div>
          </div>

          <p class="modal__note" :class="{ 'modal__note--muted': hasLinkedTasks }">
            <template v-if="hasLinkedTasks">
              当前项目已有关联任务，进度由「已完成任务数 ÷ 关联任务总数」自动计算，手动进度暂时不生效。
            </template>
            <template v-else>
              没有关联任务时，项目进度使用这里设置的手动进度；留空则显示 0%。项目状态需要你主动设置，不会随进度自动变更。
            </template>
          </p>

          <div class="modal__footer">
            <button type="button" class="btn btn--quiet" @click="close">取消</button>
            <button type="submit" class="btn btn--primary" :disabled="submitting">
              <AppIcon name="check" :size="15" />
              {{ isEdit ? '保存修改' : '创建项目' }}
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
  width: min(100%, 540px);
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
.modal__date-error {
  margin-top: -10px;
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
.field:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  background: var(--paper-deep);
}
.modal__note {
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--brand-deep);
  background: var(--brand-soft);
  border-radius: var(--r-sm);
  padding: 11px 13px;
}
.modal__note--muted {
  color: var(--ink-2);
  background: var(--surface-alt);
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
