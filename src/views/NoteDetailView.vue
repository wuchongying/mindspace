<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import NoteContent from '@/components/notes/NoteContent.vue'
import NoteRichContent from '@/components/notes/editor/NoteRichContent.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import { formatDateTime } from '@/utils/date'
import { UNCATEGORIZED_LABEL } from '@/config/notes'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const ui = useUiStore()

const noteId = computed(() => String(route.params.id ?? ''))
const summary = computed(() => workspace.getNoteSummary(noteId.value))

const deleting = ref(false)

const categoryName = computed(() => summary.value?.categoryName ?? UNCATEGORIZED_LABEL)

function openEdit() {
  void router.push(`/notes/${noteId.value}/edit`)
}

function confirmDelete() {
  const ok = workspace.deleteNote(noteId.value)
  deleting.value = false
  ui.notify(ok ? '笔记已删除' : '删除失败，笔记可能已被移除', ok ? 'success' : 'error')
  if (ok) router.push('/notes')
}

function onFavorite() {
  const note = workspace.getNoteById(noteId.value)
  if (!workspace.toggleNoteFavorite(noteId.value)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(note?.isFavorite ? '已加入收藏' : '已取消收藏')
}

function onPin() {
  const note = workspace.getNoteById(noteId.value)
  if (!workspace.toggleNotePin(noteId.value)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(note?.isPinned ? '已置顶' : '已取消置顶')
}

function unlinkProject() {
  if (!workspace.unlinkNoteFromProject(noteId.value)) {
    ui.notify('解除关联失败，请重试', 'error')
    return
  }
  ui.notify('已解除项目关联，笔记已保留')
}
</script>

<template>
  <div v-if="summary" class="detail">
    <RouterLink to="/notes" class="detail__back">
      <AppIcon name="chevron-left" :size="15" />
      返回笔记列表
    </RouterLink>

    <!-- 1. Header + meta -->
    <section class="detail-hero card">
      <div class="detail-hero__top">
        <div class="detail-hero__text">
          <div class="detail-hero__eyebrow">
            <span class="rule-accent"></span>
            <span class="eyebrow">NOTE DETAIL / {{ categoryName }}</span>
          </div>
          <h1 class="detail-hero__title">{{ summary.note.title }}</h1>

          <div class="detail-hero__badges">
            <span class="tag tag--progress">{{ categoryName }}</span>
            <span v-if="summary.note.isPinned" class="tag tag--medium">
              <AppIcon name="pin" :size="12" /> 置顶
            </span>
            <span v-if="summary.note.isFavorite" class="tag tag--overdue">
              <AppIcon name="star" :size="12" /> 收藏
            </span>
          </div>

          <div v-if="summary.note.tags.length" class="detail-hero__tags">
            <span v-for="item in summary.note.tags" :key="item" class="detail-tag">
              <AppIcon name="tag" :size="11" />{{ item }}
            </span>
          </div>

          <p class="detail-hero__time">
            创建于 {{ formatDateTime(summary.note.createdAt) }} · 更新于 {{ formatDateTime(summary.note.updatedAt) }}
          </p>
        </div>

        <aside class="detail-meta">
          <div class="eyebrow">LINKED PROJECT</div>
          <template v-if="summary.projectName && summary.note.projectId">
            <RouterLink :to="`/projects/${summary.note.projectId}`" class="detail-meta__project">
              <span class="icon-tile icon-tile--brand"><AppIcon name="layers" :size="15" /></span>
              <span class="detail-meta__project-name">{{ summary.projectName }}</span>
              <AppIcon name="arrow-up-right" :size="14" />
            </RouterLink>
            <button class="detail-meta__unlink" type="button" @click="unlinkProject">
              <AppIcon name="unlink" :size="13" />
              解除关联（保留笔记）
            </button>
          </template>
          <div v-else class="detail-meta__none">
            <AppIcon name="link" :size="14" />
            未关联项目
          </div>
        </aside>
      </div>

      <div class="detail-hero__actions">
        <button class="btn btn--primary" type="button" @click="openEdit">
          <AppIcon name="edit" :size="15" />
          编辑笔记
        </button>
        <button
          class="btn btn--quiet detail-action"
          :class="{ 'is-on': summary.note.isFavorite }"
          type="button"
          @click="onFavorite"
        >
          <AppIcon name="star" :size="15" />
          {{ summary.note.isFavorite ? '取消收藏' : '收藏' }}
        </button>
        <button
          class="btn btn--quiet detail-action"
          :class="{ 'is-on': summary.note.isPinned }"
          type="button"
          @click="onPin"
        >
          <AppIcon name="pin" :size="15" />
          {{ summary.note.isPinned ? '取消置顶' : '置顶' }}
        </button>
        <button class="btn btn--quiet detail-hero__delete" type="button" @click="deleting = true">
          <AppIcon name="trash" :size="15" />
          删除笔记
        </button>
      </div>
    </section>

    <!-- 2. Full body -->
    <section class="detail-body card" aria-label="笔记正文">
      <header class="detail-body__head">
        <div class="eyebrow">CONTENT</div>
        <h2 class="detail-body__title">正文内容</h2>
      </header>
      <div class="detail-body__content">
        <NoteRichContent
          v-if="summary.note.contentFormat === 'rich'"
          :html="summary.note.content"
        />
        <NoteContent v-else :content="summary.note.content" />
      </div>
    </section>

    <ConfirmDialog
      :open="deleting"
      :task-title="summary.note.title"
      title="删除这篇笔记？"
      :description="`「${summary.note.title}」将被永久移除，删除后无法恢复。仅被这篇笔记使用的图片资源会一并清理，关联的项目与任务不受影响。`"
      confirm-label="确认删除笔记"
      @cancel="deleting = false"
      @confirm="confirmDelete"
    />
  </div>

  <!-- Unknown / removed note id -->
  <div v-else class="detail-missing card">
    <span class="icon-tile icon-tile--coral"><AppIcon name="alert" :size="22" /></span>
    <h1>笔记不存在</h1>
    <p>这篇笔记可能已被删除，或链接已失效。</p>
    <RouterLink to="/notes" class="btn btn--primary">
      <AppIcon name="chevron-left" :size="15" />
      返回笔记列表
    </RouterLink>
  </div>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.detail__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  transition: color 0.2s var(--ease), gap 0.2s var(--ease);
}
.detail__back:hover {
  color: var(--brand);
  gap: 9px;
}
.detail-hero {
  padding: 30px 34px 22px;
}
.detail-hero__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 32px;
}
.detail-hero__text {
  min-width: 0;
  flex: 1;
}
.detail-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.detail-hero__title {
  margin-top: 16px;
  font-size: clamp(26px, 2.6vw, 34px);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
}
.detail-hero__badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.detail-hero__badges .tag svg {
  width: 12px;
  height: 12px;
}
.detail-hero__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
}
.detail-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 23px;
  padding: 0 9px;
  border-radius: 7px;
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-2);
}
.detail-tag svg {
  color: var(--ink-4);
}
.detail-hero__time {
  margin-top: 16px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
  font-variant-numeric: tabular-nums;
}
.detail-meta {
  width: 226px;
  flex-shrink: 0;
  padding: 16px 16px 15px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.detail-meta__project {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 12px;
  padding: 9px 10px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface);
  transition: border-color 0.2s var(--ease), color 0.2s var(--ease);
}
.detail-meta__project:hover {
  border-color: var(--brand-tint);
  color: var(--brand);
}
.detail-meta__project .icon-tile {
  width: 28px;
  height: 28px;
  border-radius: 8px;
}
.detail-meta__project .icon-tile :deep(svg) {
  width: 15px;
  height: 15px;
}
.detail-meta__project-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail-meta__project > svg:last-child {
  flex-shrink: 0;
  color: var(--ink-4);
}
.detail-meta__unlink {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 10px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
}
.detail-meta__unlink:hover {
  color: var(--amber-deep);
}
.detail-meta__none {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.detail-hero__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.detail-action.is-on {
  border-color: var(--brand-tint);
  color: var(--brand-deep);
  background: var(--brand-soft);
}
.detail-action.is-on svg {
  fill: currentColor;
}
.detail-hero__delete {
  color: var(--coral-deep);
}
.detail-hero__delete:hover {
  border-color: var(--coral-soft);
  color: var(--coral-deep);
  background: var(--coral-soft);
}

/* Body */
.detail-body {
  overflow: hidden;
}
.detail-body__head {
  padding: 22px 30px 18px;
  border-bottom: 1px solid var(--line);
}
.detail-body__title {
  margin-top: 8px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.015em;
}
.detail-body__content {
  padding: 26px 30px 36px;
  max-width: 820px;
}

/* Missing state */
.detail-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 620px;
  margin: 40px auto;
  padding: 48px 28px;
  text-align: center;
}
.detail-missing .icon-tile {
  width: 52px;
  height: 52px;
  border-radius: 17px;
  margin-bottom: 4px;
}
.detail-missing h1 {
  font-size: 22px;
  font-weight: 800;
}
.detail-missing p {
  font-size: 13px;
  color: var(--ink-3);
}
.detail-missing .btn {
  margin-top: 14px;
}

@media (max-width: 720px) {
  .detail {
    gap: 14px;
  }
  .detail-hero {
    padding: 24px 20px 20px;
  }
  .detail-hero__top {
    flex-direction: column;
    gap: 20px;
  }
  .detail-meta {
    width: 100%;
  }
  .detail-body__head {
    padding: 18px 18px 16px;
  }
  .detail-body__content {
    padding: 22px 18px 30px;
  }
}
</style>
