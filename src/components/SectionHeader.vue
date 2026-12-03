<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from './AppIcon.vue'

withDefaults(
  defineProps<{
    index: string
    eyebrow: string
    title: string
    to?: string
    linkText?: string
    titleId?: string
  }>(),
  { to: '', linkText: '查看全部', titleId: undefined },
)
</script>

<template>
  <header class="section-head">
    <div class="section-head__text">
      <div class="section-head__eyebrow-row">
        <span class="section-head__index">{{ index }}</span>
        <span class="section-head__eyebrow">{{ eyebrow }}</span>
      </div>
      <h2 :id="titleId" class="section-head__title">{{ title }}</h2>
    </div>
    <RouterLink v-if="to" :to="to" class="text-link">
      {{ linkText }}
      <AppIcon name="arrow-up-right" :size="14" />
    </RouterLink>
    <slot name="action" />
  </header>
</template>

<style scoped>
.section-head__text {
  min-width: 0;
}
.section-head__eyebrow-row {
  display: flex;
  align-items: baseline;
  gap: 0;
}
</style>
