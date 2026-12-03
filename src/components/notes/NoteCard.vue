<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { noteTones } from '@/config/notes'
import { formatDateTime, formatNoteTime } from '@/utils/date'
import type { NoteSummary, Tone } from '@/types'

const props = defineProps<{
  item: NoteSummary
  index: number
}>()

const emit = defineEmits<{
  edit: [id: string]
  delete: [id: string]
  favorite: [id: string]
  pin: [id: string]
}>()

const note = computed(() => props.item.note)
const tone = computed<Tone>(() => noteTones[props.index % noteTones.length])
</script>

<template>
  <article
    class="note-card card"
    :class="{ 'is-pinned': note.isPinned }"
    :style="{ '--tone': `var(--${tone})` }"
  >
    <div class="note-card__head">
      <span class="icon-tile" :class="`icon-tile--${tone}`">
        <AppIcon name="file" :size="18" />
      </span>
      <div class="note-card__title-wrap">
        <div class="note-card__badges">
          <span v-if="note.isPinned" class="mini-badge mini-badge--pin">
            <AppIcon name="pin" :size="11" /> 置顶
          </span>
          <span v-if="note.isFavorite" class="mini-badge mini-badge--fav">
            <AppIcon name="star" :size="11" /> 收藏
          </span>
        </div>
        <RouterLink :to="`/notes/${note.id}`" class="note-card__title">
          {{ note.title }}
        </RouterLink>
      </div>
    </div>

    <p class="note-card__excerpt">{{ item.excerpt }}</p>

    <div v-if="note.tags.length" class="note-card__tags">
      <span v-for="tag in note.tags" :key="tag" class="note-tag">
        <AppIcon name="tag" :size="11" />{{ tag }}
      </span>
    </div>

    <div class="note-card__meta">
      <span class="note-card__cat"><span class="note-card__cat-dot"></span>{{ item.categoryName }}</span>
      <span v-if="item.projectName" class="note-card__sep">·</span>
      <RouterLink
        v-if="item.projectName && note.projectId"
        :to="`/projects/${note.projectId}`"
        class="note-card__project"
      >
        <AppIcon name="link" :size="12" />{{ item.projectName }}
      </RouterLink>
    </div>

    <div class="note-card__times">
      <span>创建 {{ formatDateTime(note.createdAt) }}</span>
      <span>更新 {{ formatNoteTime(note.updatedAt) }}</span>
    </div>

    <footer class="note-card__foot">
      <RouterLink :to="`/notes/${note.id}`" class="btn btn--quiet btn--sm">
        查看笔记
        <AppIcon name="arrow-up-right" :size="13" />
      </RouterLink>
      <div class="note-card__actions">
        <button
          class="icon-btn"
          :class="{ 'is-on': note.isFavorite }"
          type="button"
          :aria-label="note.isFavorite ? `取消收藏「${note.title}」` : `收藏「${note.title}」`"
          :title="note.isFavorite ? '取消收藏' : '收藏'"
          @click="emit('favorite', note.id)"
        >
          <AppIcon name="star" :size="15" />
        </button>
        <button
          class="icon-btn"
          :class="{ 'is-on': note.isPinned }"
          type="button"
          :aria-label="note.isPinned ? `取消置顶「${note.title}」` : `置顶「${note.title}」`"
          :title="note.isPinned ? '取消置顶' : '置顶'"
          @click="emit('pin', note.id)"
        >
          <AppIcon name="pin" :size="15" />
        </button>
        <button
          class="icon-btn"
          type="button"
          :aria-label="`编辑「${note.title}」`"
          title="编辑"
          @click="emit('edit', note.id)"
        >
          <AppIcon name="edit" :size="15" />
        </button>
        <button
          class="icon-btn icon-btn--danger"
          type="button"
          :aria-label="`删除「${note.title}」`"
          title="删除"
          @click="emit('delete', note.id)"
        >
          <AppIcon name="trash" :size="15" />
        </button>
      </div>
    </footer>
  </article>
</template>

<style scoped>
.note-card {
  display: flex;
  flex-direction: column;
  padding: 20px 22px 0;
  transition: box-shadow 0.25s var(--ease), transform 0.25s var(--ease-pop);
}
.note-card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-3px);
}
.note-card.is-pinned {
  border-color: var(--brand-tint);
}
.note-card__head {
  display: flex;
  align-items: flex-start;
  gap: 13px;
}
.note-card__title-wrap {
  flex: 1;
  min-width: 0;
}
.note-card__badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
  min-height: 0;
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
.mini-badge--pin {
  background: var(--brand-soft);
  color: var(--brand-deep);
}
.mini-badge--fav {
  background: var(--amber-soft);
  color: var(--amber-deep);
}
.note-card__title {
  display: block;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.2s var(--ease);
}
.note-card__title:hover {
  color: var(--brand);
}
.note-card__excerpt {
  margin-top: 13px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 40px;
}
.note-card__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.note-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 21px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-2);
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note-tag svg {
  flex-shrink: 0;
  color: var(--ink-4);
}
.note-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.note-card__cat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-2);
}
.note-card__cat-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tone, var(--brand));
}
.note-card__sep {
  color: var(--ink-4);
}
.note-card__project {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--brand);
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note-card__project:hover {
  text-decoration: underline;
}
.note-card__times {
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
.note-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding: 13px 0 14px;
  border-top: 1px solid var(--line-soft);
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
.note-card__actions {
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
  .note-card {
    padding: 18px 16px 0;
  }
  .note-card__foot {
    gap: 8px;
  }
}
</style>
