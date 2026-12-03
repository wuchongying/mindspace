<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

/** Three-way guard dialog: saving, discarding and staying are all explicit,
 *  so the editor never silently drops what the user has written. */
defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ save: []; discard: []; cancel: [] }>()
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="leave-backdrop" @click.self="emit('cancel')">
      <div class="leave card" role="alertdialog" aria-modal="true" aria-labelledby="leave-title">
        <div class="leave__head">
          <span class="icon-tile icon-tile--amber"><AppIcon name="alert" :size="20" /></span>
          <div>
            <div class="eyebrow">UNSAVED CHANGES</div>
            <h2 id="leave-title" class="leave__title">还有未保存的内容</h2>
          </div>
        </div>
        <p class="leave__desc">
          「{{ title || '未命名笔记' }}」有尚未保存的修改。你可以先保存、放弃修改，或继续留在编辑页面。
        </p>
        <div class="leave__actions">
          <button class="btn btn--quiet" type="button" @click="emit('cancel')">继续编辑</button>
          <button class="btn btn--quiet leave__discard" type="button" @click="emit('discard')">放弃更改</button>
          <button class="btn btn--primary" type="button" @click="emit('save')">
            <AppIcon name="check" :size="15" />保存并离开
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.leave-backdrop {
  position: fixed;
  inset: 0;
  z-index: 95;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(20, 38, 78, 0.34);
}
.leave {
  width: min(100%, 480px);
  padding: 26px 28px 22px;
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  transition: transform 0.24s var(--ease-pop), opacity 0.22s var(--ease);
}
.fade-enter-from .leave,
.fade-leave-to .leave {
  transform: translateY(14px) scale(0.96);
  opacity: 0;
}
.leave__head {
  display: flex;
  align-items: center;
  gap: 14px;
}
.leave__head .icon-tile {
  width: 42px;
  height: 42px;
  border-radius: 13px;
}
.leave__title {
  margin-top: 6px;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.leave__desc {
  margin-top: 18px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
}
.leave__actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.leave__discard {
  color: var(--coral-deep);
}
.leave__discard:hover {
  border-color: var(--coral-soft);
  background: var(--coral-soft);
}
@media (max-width: 520px) {
  .leave {
    padding: 22px 18px 18px;
  }
  .leave__actions {
    justify-content: stretch;
  }
  .leave__actions .btn {
    flex: 1 1 auto;
  }
}
</style>
