<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

withDefaults(
  defineProps<{
    variant: 'empty' | 'filtered'
    keyword?: string
  }>(),
  { keyword: '' },
)

const emit = defineEmits<{ create: []; reset: [] }>()
</script>

<template>
  <div class="empty">
    <span
      class="icon-tile empty__icon"
      :class="variant === 'empty' ? 'icon-tile--brand' : 'icon-tile--sky'"
    >
      <AppIcon :name="variant === 'empty' ? 'ideas' : 'search'" :size="22" />
    </span>

    <h3 class="empty__title">
      {{ variant === 'empty' ? '这里还没有灵感' : '没有找到匹配的灵感' }}
    </h3>
    <p class="empty__desc">
      <template v-if="variant === 'empty'">
        想到什么就先记下来，之后可以再整理成任务。
      </template>
      <template v-else>
        <template v-if="keyword">没有与「{{ keyword }}」相关的灵感。</template>
        <template v-else>当前筛选条件下没有灵感。</template>
        换个关键词或清除筛选再试试。
      </template>
    </p>

    <button
      v-if="variant === 'empty'"
      class="btn btn--primary empty__action"
      type="button"
      @click="emit('create')"
    >
      <AppIcon name="plus" :size="15" />
      新建灵感
    </button>
    <button v-else class="btn btn--quiet empty__action" type="button" @click="emit('reset')">
      清除筛选
    </button>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 56px 20px 60px;
  text-align: center;
}
.empty__icon {
  width: 54px;
  height: 54px;
  border-radius: 17px;
  margin-bottom: 6px;
}
.empty__icon :deep(svg) {
  width: 24px;
  height: 24px;
}
.empty__title {
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.empty__desc {
  max-width: 340px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-3);
  overflow-wrap: anywhere;
}
.empty__action {
  margin-top: 12px;
}

@media (max-width: 520px) {
  .empty {
    padding: 42px 16px 48px;
  }
}
</style>
