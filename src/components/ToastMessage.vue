<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <Transition name="pop">
    <div
      v-if="ui.toast"
      :key="ui.toast.id"
      class="toast"
      :class="{ 'toast--error': ui.toast.tone === 'error' }"
      role="status"
      @click="ui.dismissToast()"
    >
      <span class="toast__icon">
        <AppIcon :name="ui.toast.tone === 'error' ? 'alert' : 'check'" :size="13" :stroke-width="2.6" />
      </span>
      <span>{{ ui.toast.message }}</span>
    </div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 17px 11px 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--ink);
  font-size: 12.5px;
  font-weight: 700;
  box-shadow: var(--shadow-card-hover);
  cursor: pointer;
}
.toast__icon {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--mint);
  color: #fff;
  flex-shrink: 0;
}
.toast--error {
  border-color: var(--coral-soft);
}
.toast--error .toast__icon {
  background: var(--coral);
}
@media (max-width: 720px) {
  .toast {
    right: 16px;
    left: 16px;
    bottom: 16px;
    justify-content: center;
  }
}
</style>
