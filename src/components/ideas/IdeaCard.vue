<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { ideaStatusLabels, ideaTones } from '@/config/ideas'
import { formatDateTime, formatNoteTime } from '@/utils/date'
import type { IdeaSummary, Tone } from '@/types'

const props = defineProps<{
  item: IdeaSummary
  index: number
}>()

const emit = defineEmits<{
  edit: [id: string]
  delete: [id: string]
  favorite: [id: string]
  convert: [id: string]
  reconvert: [id: string]
}>()

const idea = computed(() => props.item.idea)
const tone = computed<Tone>(() => ideaTones[props.index % ideaTones.length])
const isConverted = computed(() => idea.value.status === 'converted')
</script>

<template>
  <article class="idea-card card" :style="{ '--tone': `var(--${tone})` }">
    <div class="idea-card__head">
      <span class="icon-tile" :class="`icon-tile--${tone}`">
        <AppIcon name="ideas" :size="18" />
      </span>
      <div class="idea-card__title-wrap">
        <div class="idea-card__badges">
          <span v-if="idea.isFavorite" class="mini-badge mini-badge--fav">
            <AppIcon name="star" :size="11" /> 收藏
          </span>
          <span
            class="mini-badge"
            :class="isConverted ? 'mini-badge--done' : 'mini-badge--open'"
          >
            <AppIcon :name="isConverted ? 'check' : 'spark'" :size="11" />
            {{ ideaStatusLabels[idea.status] }}
          </span>
        </div>
        <RouterLink :to="`/ideas/${idea.id}`" class="idea-card__title">
          {{ idea.title }}
        </RouterLink>
      </div>
    </div>

    <p class="idea-card__excerpt">{{ item.excerpt }}</p>

    <div v-if="idea.tags.length" class="idea-card__tags">
      <span v-for="tag in idea.tags" :key="tag" class="idea-tag">
        <AppIcon name="tag" :size="11" />{{ tag }}
      </span>
    </div>

    <div class="idea-card__meta">
      <span class="idea-card__cat"><span class="idea-card__cat-dot"></span>{{ item.categoryName }}</span>
      <template v-if="item.projectName && idea.projectId">
        <span class="idea-card__sep">·</span>
        <RouterLink :to="`/projects/${idea.projectId}`" class="idea-card__project">
          <AppIcon name="link" :size="12" />{{ item.projectName }}
        </RouterLink>
      </template>
    </div>

    <div class="idea-card__conversion" :class="{ 'is-converted': isConverted }">
      <template v-if="!isConverted">
        <AppIcon name="spark" :size="13" />
        <span>还没有转化为任务</span>
      </template>
      <template v-else-if="item.convertedTask">
        <AppIcon name="check" :size="13" />
        <span class="idea-card__task-name">已转化为「{{ item.convertedTask.title }}」</span>
      </template>
      <template v-else>
        <AppIcon name="alert" :size="13" />
        <span>关联的任务已被删除，可重新转化</span>
      </template>
    </div>

    <div class="idea-card__times">
      <span>创建 {{ formatDateTime(idea.createdAt) }}</span>
      <span>更新 {{ formatNoteTime(idea.updatedAt) }}</span>
    </div>

    <footer class="idea-card__foot">
      <div class="idea-card__primary">
        <button
          v-if="!isConverted"
          class="btn btn--primary btn--sm"
          type="button"
          :aria-label="`将「${idea.title}」转为任务`"
          @click="emit('convert', idea.id)"
        >
          <AppIcon name="tasks" :size="13" />
          转为任务
        </button>
        <template v-else>
          <RouterLink to="/tasks" class="btn btn--quiet btn--sm">
            查看任务
            <AppIcon name="arrow-up-right" :size="13" />
          </RouterLink>
          <button
            class="idea-card__reconvert"
            type="button"
            :aria-label="`重新转化「${idea.title}」`"
            title="重新转化会新建一条任务，原任务保留"
            @click="emit('reconvert', idea.id)"
          >
            <AppIcon name="redo" :size="12" />
            重新转化
          </button>
        </template>
      </div>
      <div class="idea-card__actions">
        <button
          class="icon-btn"
          :class="{ 'is-on': idea.isFavorite }"
          type="button"
          :aria-label="idea.isFavorite ? `取消收藏「${idea.title}」` : `收藏「${idea.title}」`"
          :title="idea.isFavorite ? '取消收藏' : '收藏'"
          @click="emit('favorite', idea.id)"
        >
          <AppIcon name="star" :size="15" />
        </button>
        <button
          class="icon-btn"
          type="button"
          :aria-label="`编辑「${idea.title}」`"
          title="编辑"
          @click="emit('edit', idea.id)"
        >
          <AppIcon name="edit" :size="15" />
        </button>
        <button
          class="icon-btn icon-btn--danger"
          type="button"
          :aria-label="`删除「${idea.title}」`"
          title="删除"
          @click="emit('delete', idea.id)"
        >
          <AppIcon name="trash" :size="15" />
        </button>
      </div>
    </footer>
  </article>
</template>

<style scoped>
.idea-card {
  display: flex;
  flex-direction: column;
  padding: 20px 22px 0;
  transition: box-shadow 0.25s var(--ease), transform 0.25s var(--ease-pop);
}
.idea-card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-3px);
}
.idea-card__head {
  display: flex;
  align-items: flex-start;
  gap: 13px;
}
.idea-card__title-wrap {
  flex: 1;
  min-width: 0;
}
.idea-card__badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}
.mini-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
}
.mini-badge--fav {
  background: var(--amber-soft);
  color: var(--amber-deep);
}
.mini-badge--done {
  background: var(--mint-soft);
  color: var(--mint-deep);
}
.mini-badge--open {
  background: var(--surface-alt);
  border: 1px solid var(--line);
  color: var(--ink-3);
}
.idea-card__title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
  transition: color 0.2s var(--ease);
}
.idea-card__title:hover {
  color: var(--brand);
}
.idea-card__excerpt {
  margin-top: 13px;
  min-height: 40px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.idea-card__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.idea-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 21px;
  max-width: 140px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.idea-tag svg {
  flex-shrink: 0;
  color: var(--ink-4);
}
.idea-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.idea-card__cat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-2);
}
.idea-card__cat-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tone, var(--brand));
}
.idea-card__sep {
  color: var(--ink-4);
}
.idea-card__project {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--brand);
}
.idea-card__project:hover {
  text-decoration: underline;
}
.idea-card__conversion {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 13px;
  padding: 8px 11px;
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.idea-card__conversion.is-converted {
  background: var(--mint-soft);
  border-color: var(--mint-soft);
  color: var(--mint-deep);
}
.idea-card__conversion svg {
  flex-shrink: 0;
}
.idea-card__task-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.idea-card__times {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
  font-variant-numeric: tabular-nums;
}
.idea-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding: 13px 0 14px;
  border-top: 1px solid var(--line-soft);
}
.idea-card__primary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.btn--sm {
  height: 30px;
  padding: 0 11px;
  font-size: 11.5px;
}
.btn--sm svg {
  width: 13px;
  height: 13px;
}
.idea-card__reconvert {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
}
.idea-card__reconvert:hover {
  color: var(--brand);
  text-decoration: underline;
}
.idea-card__actions {
  display: flex;
  align-items: center;
  gap: 2px;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--ink-3);
  transition: background 0.2s var(--ease), color 0.2s var(--ease);
}
.icon-btn:hover {
  background: var(--brand-soft);
  color: var(--brand);
}
.icon-btn.is-on {
  color: var(--amber-deep);
  background: var(--amber-soft);
}
.icon-btn.is-on svg {
  fill: currentColor;
}
.icon-btn--danger:hover {
  background: var(--coral-soft);
  color: var(--coral-deep);
}

@media (max-width: 520px) {
  .idea-card {
    padding: 18px 16px 0;
  }
}
</style>
