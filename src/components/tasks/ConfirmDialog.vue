<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

/** Shared destructive-action dialog. Phase 2 callers pass only `taskTitle`;
 *  phase 3 passes custom copy. Defaults keep the original task wording intact. */
const props = withDefaults(
  defineProps<{
    open: boolean
    taskTitle: string
    title?: string
    description?: string
    confirmLabel?: string
  }>(),
  { title: '', description: '', confirmLabel: '' },
)

const emit = defineEmits<{ confirm: []; cancel: [] }>()

const heading = () => props.title || '删除这条任务？'
const body = () =>
  props.description || `「${props.taskTitle}」将被永久移除，删除后无法恢复。`
const actionLabel = () => props.confirmLabel || '确认删除'

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) emit('cancel')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="modal-backdrop" @click.self="emit('cancel')">
      <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <span class="icon-tile icon-tile--coral confirm__icon">
          <AppIcon name="trash" :size="20" />
        </span>
        <h2 id="confirm-title" class="confirm__title">{{ heading() }}</h2>
        <p class="confirm__desc">{{ body() }}</p>

        <div class="confirm__footer">
          <button class="btn btn--quiet" type="button" @click="emit('cancel')">取消</button>
          <button class="btn btn--danger" type="button" @click="emit('confirm')">
            <AppIcon name="trash" :size="15" />
            {{ actionLabel() }}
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
  z-index: 95;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(20, 38, 78, 0.34);
}
.modal {
  width: min(100%, 400px);
  padding: 28px 28px 24px;
  background: var(--surface);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  text-align: center;
  transition: transform 0.24s var(--ease-pop), opacity 0.22s var(--ease);
}
.fade-enter-from .modal,
.fade-leave-to .modal {
  transform: translateY(14px) scale(0.96);
  opacity: 0;
}
.confirm__icon {
  width: 48px;
  height: 48px;
  margin: 0 auto 18px;
  border-radius: 15px;
}
.confirm__icon :deep(svg) {
  width: 22px;
  height: 22px;
}
.confirm__title {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.confirm__desc {
  margin-top: 10px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.confirm__footer {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 26px;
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
}
</style>
