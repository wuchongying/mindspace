<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import IdeasHeader from '@/components/ideas/IdeasHeader.vue'
import IdeaQuickBar from '@/components/ideas/IdeaQuickBar.vue'
import IdeaFilters from '@/components/ideas/IdeaFilters.vue'
import IdeaCard from '@/components/ideas/IdeaCard.vue'
import IdeaEmptyState from '@/components/ideas/IdeaEmptyState.vue'
import IdeaFormDialog from '@/components/ideas/IdeaFormDialog.vue'
import IdeaCategoryDialog from '@/components/ideas/IdeaCategoryDialog.vue'
import IdeaConvertDialog from '@/components/ideas/IdeaConvertDialog.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import { useIdeaFilters } from '@/composables/useIdeaFilters'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const ui = useUiStore()

const {
  keyword,
  quick,
  category,
  tag,
  project,
  sort,
  allTags,
  categoryCounts,
  quickCounts,
  filteredIdeas,
  hasActiveFilters,
  resetFilters,
  applyProjectFromQuery,
} = useIdeaFilters(() => workspace.ideaSummaries)

const formOpen = ref(false)
const editingId = ref<string | null>(null)
const categoryDialogOpen = ref(false)
const deletingId = ref<string | null>(null)
const convertId = ref<string | null>(null)
const convertForce = ref(false)

const deletingSummary = computed(() =>
  deletingId.value ? workspace.getIdeaSummary(deletingId.value) : undefined,
)

function openCreate() {
  editingId.value = null
  formOpen.value = true
}

function openEdit(id: string) {
  editingId.value = id
  formOpen.value = true
}

function closeForm() {
  formOpen.value = false
  editingId.value = null
}

/** Legacy / convenience deep link: /ideas?create=1 opens the create dialog. */
watch(
  () => route.query.create,
  (value) => {
    if (value === '1') {
      openCreate()
      // Only strip `create`; keep `?project=` so combined deep links still
      // land on the right filter after the dialog is opened.
      const next = { ...route.query }
      delete next.create
      void router.replace({ path: '/ideas', query: next })
    }
  },
  { immediate: true },
)

/** Deep link from a project detail page: /ideas?project=<id>. */
watch(
  () => route.query.project,
  (value) => {
    applyProjectFromQuery(value, new Set(workspace.projects.map((item) => item.id)))
  },
  { immediate: true },
)

function handleReset() {
  resetFilters()
  if (route.query.project || route.query.create) void router.replace('/ideas')
}

function requestDelete(id: string) {
  deletingId.value = id
}

function confirmDelete() {
  if (!deletingId.value) return
  const ok = workspace.deleteIdea(deletingId.value)
  deletingId.value = null
  ui.notify(ok ? '灵感已删除' : '删除失败，灵感可能已被移除', ok ? 'success' : 'error')
}

function onFavorite(id: string) {
  const idea = workspace.getIdeaById(id)
  if (!workspace.toggleIdeaFavorite(id)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(idea?.isFavorite ? '已加入收藏' : '已取消收藏')
}

/** Only open-ideas get the normal conversion. A converted idea must be
 *  re-converted through its explicit "重新转化" control (force = true). */
function onConvert(id: string) {
  convertForce.value = false
  convertId.value = id
}

function onReconvert(id: string) {
  convertForce.value = true
  convertId.value = id
}

function closeConvert() {
  convertId.value = null
  convertForce.value = false
}
</script>

<template>
  <div class="ideas-page">
    <IdeasHeader
      :total="workspace.totalIdeaCount"
      :favorite="workspace.favoriteIdeaCount"
      :converted="workspace.convertedIdeaCount"
      :recent="workspace.recentIdeaCount"
      @create="openCreate"
    />

    <div v-if="workspace.storageError" class="ideas-notice">
      <AppIcon name="alert" :size="16" />
      <span>{{ workspace.storageError }}</span>
      <button type="button" @click="workspace.dismissStorageError()">知道了</button>
    </div>

    <section class="ideas-filter card" aria-label="灵感筛选">
      <IdeaQuickBar
        v-model:active="quick"
        :counts="quickCounts"
        @manage="categoryDialogOpen = true"
      />
      <IdeaFilters
        v-model:keyword="keyword"
        v-model:category="category"
        v-model:tag="tag"
        v-model:project="project"
        v-model:sort="sort"
        :categories="workspace.ideaCategories"
        :tags="allTags"
        :projects="workspace.projects"
        :category-counts="categoryCounts"
        :result-count="filteredIdeas.length"
        :total-count="workspace.totalIdeaCount"
        :has-active-filters="hasActiveFilters"
        @reset="handleReset"
      />
    </section>

    <div v-if="filteredIdeas.length" class="ideas-grid">
      <IdeaCard
        v-for="(item, index) in filteredIdeas"
        :key="item.idea.id"
        :item="item"
        :index="index"
        @edit="openEdit"
        @delete="requestDelete"
        @favorite="onFavorite"
        @convert="onConvert"
        @reconvert="onReconvert"
      />
    </div>

    <section v-else class="ideas-empty card" aria-label="空状态">
      <IdeaEmptyState
        :variant="workspace.totalIdeaCount === 0 ? 'empty' : 'filtered'"
        :keyword="keyword.trim()"
        @create="openCreate"
        @reset="handleReset"
      />
    </section>

    <footer class="ideas-foot">
      <span>共 {{ filteredIdeas.length }} / {{ workspace.totalIdeaCount }} 条灵感</span>
      <span class="ideas-foot__sep">·</span>
      <span>灵感保存在本机浏览器，转化后的任务与任务模块实时同步</span>
    </footer>

    <IdeaFormDialog
      :open="formOpen"
      :idea-id="editingId"
      @close="closeForm"
    />

    <IdeaCategoryDialog
      :open="categoryDialogOpen"
      @close="categoryDialogOpen = false"
    />

    <IdeaConvertDialog
      :open="convertId !== null"
      :idea-id="convertId"
      :force="convertForce"
      @close="closeConvert"
    />

    <ConfirmDialog
      :open="deletingId !== null"
      :task-title="deletingSummary?.idea.title ?? ''"
      title="删除这条灵感？"
      :description="`「${deletingSummary?.idea.title ?? ''}」将被永久移除，删除后无法恢复。由它转化出的任务不会被删除。`"
      confirm-label="确认删除灵感"
      @cancel="deletingId = null"
      @confirm="confirmDelete"
    />
  </div>
</template>

<style scoped>
.ideas-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.ideas-notice {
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
.ideas-notice > span {
  flex: 1;
}
.ideas-notice button {
  font-size: 11.5px;
  font-weight: 700;
  text-decoration: underline;
}
.ideas-filter {
  overflow: hidden;
}
.ideas-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: stretch;
}
.ideas-grid > * {
  min-width: 0;
}
.ideas-empty {
  overflow: hidden;
}
.ideas-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 0 4px 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.ideas-foot__sep {
  color: var(--ink-4);
}

@media (max-width: 900px) {
  .ideas-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .ideas-page {
    gap: 14px;
  }
  .ideas-grid {
    gap: 14px;
  }
}
</style>
