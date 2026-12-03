<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import NotesHeader from '@/components/notes/NotesHeader.vue'
import NoteCategoryBar from '@/components/notes/NoteCategoryBar.vue'
import NoteFilters from '@/components/notes/NoteFilters.vue'
import NoteCard from '@/components/notes/NoteCard.vue'
import NoteCategoryDialog from '@/components/notes/NoteCategoryDialog.vue'
import NoteEmptyState from '@/components/notes/NoteEmptyState.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import { useNoteFilters } from '@/composables/useNoteFilters'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const ui = useUiStore()

const {
  keyword,
  category,
  tag,
  project,
  favoriteOnly,
  sort,
  allTags,
  categoryCounts,
  favoriteCount,
  filteredNotes,
  hasActiveFilters,
  resetFilters,
} = useNoteFilters(() => workspace.noteSummaries)

const categoryDialogOpen = ref(false)
const deletingId = ref<string | null>(null)

const deletingSummary = computed(() =>
  deletingId.value ? workspace.getNoteSummary(deletingId.value) : undefined,
)

function openCreate() {
  void router.push('/notes/new')
}

function openEdit(id: string) {
  void router.push(`/notes/${id}/edit`)
}

/** legacy `?create=1` deep links still work: they now open the full-page
 *  editor instead of the removed modal form. */
watch(
  () => route.query.create,
  (value) => {
    if (value === '1') void router.replace('/notes/new')
  },
  { immediate: true },
)

function requestDelete(id: string) {
  deletingId.value = id
}

function confirmDelete() {
  if (!deletingId.value) return
  const ok = workspace.deleteNote(deletingId.value)
  deletingId.value = null
  ui.notify(ok ? '笔记已删除' : '删除失败，笔记可能已被移除', ok ? 'success' : 'error')
}

function onFavorite(id: string) {
  const note = workspace.getNoteById(id)
  if (!workspace.toggleNoteFavorite(id)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(note?.isFavorite ? '已加入收藏' : '已取消收藏')
}

function onPin(id: string) {
  const note = workspace.getNoteById(id)
  if (!workspace.toggleNotePin(id)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(note?.isPinned ? '已置顶' : '已取消置顶')
}
</script>

<template>
  <div class="notes-page">
    <NotesHeader
      :total="workspace.totalNoteCount"
      :favorite="workspace.favoriteNoteCount"
      :pinned="workspace.pinnedNoteCount"
      :recent="workspace.recentNoteCount"
      @create="openCreate"
    />

    <div v-if="workspace.storageError" class="notes-notice">
      <AppIcon name="alert" :size="16" />
      <span>{{ workspace.storageError }}</span>
      <button type="button" @click="workspace.dismissStorageError()">知道了</button>
    </div>

    <section class="notes-filter card" aria-label="笔记筛选">
      <NoteCategoryBar
        v-model:active="category"
        :categories="workspace.noteCategories"
        :counts="categoryCounts"
        @manage="categoryDialogOpen = true"
      />
      <NoteFilters
        v-model:keyword="keyword"
        v-model:tag="tag"
        v-model:project="project"
        v-model:favorite-only="favoriteOnly"
        v-model:sort="sort"
        :tags="allTags"
        :projects="workspace.projects"
        :favorite-count="favoriteCount"
        :result-count="filteredNotes.length"
        :total-count="workspace.totalNoteCount"
        :has-active-filters="hasActiveFilters"
        @reset="resetFilters"
      />
    </section>

    <div v-if="filteredNotes.length" class="notes-grid">
      <NoteCard
        v-for="(item, index) in filteredNotes"
        :key="item.note.id"
        :item="item"
        :index="index"
        @edit="openEdit"
        @delete="requestDelete"
        @favorite="onFavorite"
        @pin="onPin"
      />
    </div>

    <section v-else class="notes-empty card" aria-label="空状态">
      <NoteEmptyState
        :variant="workspace.totalNoteCount === 0 ? 'empty' : 'filtered'"
        :keyword="keyword.trim()"
        @create="openCreate"
        @reset="resetFilters"
      />
    </section>

    <footer class="notes-foot">
      <span>共 {{ filteredNotes.length }} / {{ workspace.totalNoteCount }} 篇笔记</span>
      <span class="notes-foot__sep">·</span>
      <span>笔记、分类与图片保存在本机浏览器，刷新不会丢失</span>
    </footer>

    <NoteCategoryDialog
      :open="categoryDialogOpen"
      @close="categoryDialogOpen = false"
    />

    <ConfirmDialog
      :open="deletingId !== null"
      :task-title="deletingSummary?.note.title ?? ''"
      title="删除这篇笔记？"
      :description="`「${deletingSummary?.note.title ?? ''}」将被永久移除，删除后无法恢复。仅被这篇笔记使用的图片资源会一并清理，关联的项目与任务不受影响。`"
      confirm-label="确认删除笔记"
      @cancel="deletingId = null"
      @confirm="confirmDelete"
    />
  </div>
</template>

<style scoped>
.notes-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.notes-notice {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--r-md);
  background: var(--coral-soft);
  color: var(--coral-deep);
  font-size: 12px;
  font-weight: 600;
}
.notes-notice > span {
  flex: 1;
}
.notes-notice button {
  font-size: 11.5px;
  font-weight: 700;
  text-decoration: underline;
}
.notes-filter {
  overflow: hidden;
}
.notes-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: stretch;
}
.notes-grid > * {
  min-width: 0;
}
.notes-empty {
  overflow: hidden;
}
.notes-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 0 4px 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.notes-foot__sep {
  color: var(--ink-4);
}

@media (max-width: 900px) {
  .notes-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .notes-page {
    gap: 14px;
  }
  .notes-grid {
    gap: 14px;
  }
}
</style>
