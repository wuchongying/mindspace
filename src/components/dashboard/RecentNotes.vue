<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SectionHeader from '@/components/SectionHeader.vue'
import { useWorkspaceStore } from '@/stores/workspace'
import { formatNoteTime } from '@/utils/date'
import type { Tone } from '@/types'

const workspace = useWorkspaceStore()

/** Rotating bright tones — easy to extend when more playful accents arrive. */
const noteTones: Tone[] = ['sky', 'violet', 'mint']
</script>

<template>
  <section class="panel card" aria-labelledby="notes-title">
    <SectionHeader
      index="02"
      eyebrow="RECENT NOTES"
      title="最近笔记"
      title-id="notes-title"
      to="/notes"
    />

    <ul v-if="workspace.recentNotes.length" class="note-list">
      <li v-for="(item, index) in workspace.recentNotes" :key="item.note.id">
        <RouterLink :to="`/notes/${item.note.id}`" class="note-row">
          <span class="icon-tile" :class="`icon-tile--${noteTones[index % noteTones.length]}`">
            <AppIcon name="file" :size="17" />
          </span>
          <span class="note-row__body">
            <span class="note-row__title">{{ item.note.title }}</span>
            <span class="note-row__excerpt">{{ item.excerpt }}</span>
            <span class="note-row__meta">
              <span class="note-row__cat">{{ item.categoryName }}</span>
              <span class="note-row__sep">·</span>
              <span>{{ formatNoteTime(item.note.updatedAt) }}</span>
            </span>
          </span>
          <AppIcon name="arrow-up-right" :size="15" class="note-row__arrow" />
        </RouterLink>
      </li>
    </ul>

    <div v-else class="note-empty">
      <span class="icon-tile icon-tile--sky"><AppIcon name="notes" :size="20" /></span>
      <p>还没有笔记，去写下第一条吧。</p>
      <RouterLink to="/notes/new" class="btn btn--quiet btn--sm">
        <AppIcon name="plus" :size="14" />
        新建笔记
      </RouterLink>
    </div>

    <div class="notes-foot">
      <span>共 {{ workspace.totalNoteCount }} 篇笔记</span>
      <RouterLink to="/notes" class="text-link">全部笔记 <AppIcon name="arrow-right" :size="13" /></RouterLink>
    </div>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  padding: 22px 24px 20px;
}
.note-list {
  margin-top: 6px;
}
.note-row {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 15px 2px;
  border-bottom: 1px solid var(--line-soft);
  transition: padding-left 0.2s var(--ease);
}
.note-list li:last-child .note-row {
  border-bottom: 0;
}
.note-row:hover {
  padding-left: 8px;
}
.note-row__body {
  display: block;
  flex: 1;
  min-width: 0;
}
.note-row__title {
  display: block;
  font-size: 13.5px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note-row:hover .note-row__title {
  color: var(--brand);
}
.note-row__excerpt {
  display: block;
  margin-top: 5px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note-row__meta {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.note-row__cat {
  color: var(--sky-deep);
}
.note-row__sep {
  color: var(--ink-4);
}
.note-row__arrow {
  flex-shrink: 0;
  color: var(--ink-4);
  transition: color 0.2s var(--ease);
}
.note-row:hover .note-row__arrow {
  color: var(--brand);
}
.note-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 30px 12px 34px;
  text-align: center;
}
.note-empty .icon-tile {
  width: 46px;
  height: 46px;
  border-radius: 15px;
}
.note-empty p {
  font-size: 12.5px;
  color: var(--ink-3);
}
.btn--sm {
  height: 32px;
  padding: 0 13px;
  font-size: 12px;
}
.notes-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
  padding-top: 18px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.notes-foot .text-link {
  font-size: 11px;
}

@media (max-width: 520px) {
  .panel {
    padding: 20px 18px 18px;
  }
}
</style>
