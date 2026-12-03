<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import ProjectsHeader from '@/components/projects/ProjectsHeader.vue'
import ProjectFilters from '@/components/projects/ProjectFilters.vue'
import ProjectCard from '@/components/projects/ProjectCard.vue'
import ProjectFormDialog from '@/components/projects/ProjectFormDialog.vue'
import ProjectEmptyState from '@/components/projects/ProjectEmptyState.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import { useProjectFilters } from '@/composables/useProjectFilters'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()
const ui = useUiStore()

const {
  keyword,
  status,
  progress,
  sort,
  counts,
  filteredProjects,
  hasActiveFilters,
  resetFilters,
} = useProjectFilters(() => workspace.projectSummaries)

const formOpen = ref(false)
const editingProjectId = ref<string | null>(null)
const deletingId = ref<string | null>(null)

const editingSummary = computed(() =>
  editingProjectId.value ? workspace.getProjectSummary(editingProjectId.value) : undefined,
)
const deletingSummary = computed(() =>
  deletingId.value ? workspace.getProjectSummary(deletingId.value) : undefined,
)
const deletingNoteCount = computed(() =>
  deletingId.value
    ? workspace.notes.filter((note) => note.projectId === deletingId.value).length
    : 0,
)
const deletingIdeaCount = computed(() =>
  deletingId.value ? workspace.getIdeasByProject(deletingId.value).length : 0,
)
const deleteDescription = computed(() => {
  const name = deletingSummary.value?.project.name ?? ''
  const parts: string[] = []
  const taskCount = deletingSummary.value?.taskCount ?? 0
  if (taskCount) parts.push(`${taskCount} 项任务`)
  if (deletingNoteCount.value) parts.push(`${deletingNoteCount.value} 篇笔记`)
  if (deletingIdeaCount.value) parts.push(`${deletingIdeaCount.value} 条灵感`)
  const retain = parts.length
    ? `关联的${parts.join('、')}不会被删除，只会解除与项目的关联。`
    : '该项目暂无关联的任务、笔记或灵感。'
  return `「${name}」将被删除。${retain}删除后无法恢复。`
})

function openCreate() {
  editingProjectId.value = null
  formOpen.value = true
}

function openEdit(id: string) {
  editingProjectId.value = id
  formOpen.value = true
}

function closeForm() {
  formOpen.value = false
  editingProjectId.value = null
}

function requestDelete(id: string) {
  deletingId.value = id
}

function cancelDelete() {
  deletingId.value = null
}

function confirmDelete() {
  if (!deletingId.value) return
  const ok = workspace.deleteProject(deletingId.value)
  deletingId.value = null
  ui.notify(ok ? '项目已删除，关联任务、笔记与灵感已保留' : '删除失败，项目可能已被移除', ok ? 'success' : 'error')
}
</script>

<template>
  <div class="projects-page">
    <ProjectsHeader
      :total="workspace.totalProjectCount"
      :in-progress="workspace.inProgressProjectCount"
      :completed="workspace.completedProjectCount"
      :average-progress="workspace.averageProjectProgress"
      @create="openCreate"
    />

    <div v-if="workspace.storageError" class="projects-notice">
      <AppIcon name="alert" :size="16" />
      <span>{{ workspace.storageError }}</span>
      <button type="button" @click="workspace.dismissStorageError()">知道了</button>
    </div>

    <section class="projects-filter card" aria-label="项目筛选">
      <ProjectFilters
        v-model:status="status"
        v-model:progress="progress"
        v-model:sort="sort"
        v-model:keyword="keyword"
        :counts="counts"
        :result-count="filteredProjects.length"
        :total-count="workspace.totalProjectCount"
        :has-active-filters="hasActiveFilters"
        @reset="resetFilters"
      />
    </section>

    <div v-if="filteredProjects.length" class="projects-grid">
      <ProjectCard
        v-for="item in filteredProjects"
        :key="item.project.id"
        :summary="item"
        @edit="openEdit"
        @delete="requestDelete"
      />
    </div>

    <section v-else class="projects-empty card" aria-label="空状态">
      <ProjectEmptyState
        :variant="workspace.totalProjectCount === 0 ? 'empty' : 'filtered'"
        :keyword="keyword.trim()"
        @create="openCreate"
        @reset="resetFilters"
      />
    </section>

    <footer class="projects-foot">
      <span>共 {{ filteredProjects.length }} / {{ workspace.totalProjectCount }} 个项目</span>
      <span class="projects-foot__sep">·</span>
      <span>项目与任务数据保存在本机浏览器，刷新不会丢失</span>
    </footer>

    <ProjectFormDialog
      :open="formOpen"
      :project-id="editingProjectId"
      :has-linked-tasks="(editingSummary?.taskCount ?? 0) > 0"
      @close="closeForm"
    />

    <ConfirmDialog
      :open="deletingId !== null"
      :task-title="deletingSummary?.project.name ?? ''"
      title="删除这个项目？"
      :description="deleteDescription"
      confirm-label="确认删除项目"
      @cancel="cancelDelete"
      @confirm="confirmDelete"
    />
  </div>
</template>

<style scoped>
.projects-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.projects-notice {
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
.projects-notice > span {
  flex: 1;
}
.projects-notice button {
  font-size: 11.5px;
  font-weight: 700;
  text-decoration: underline;
}
.projects-filter {
  overflow: hidden;
}
.projects-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: stretch;
}
.projects-grid > * {
  min-width: 0;
}
.projects-empty {
  overflow: hidden;
}
.projects-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 0 4px 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.projects-foot__sep {
  color: var(--ink-4);
}

@media (max-width: 900px) {
  .projects-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .projects-page {
    gap: 14px;
  }
  .projects-grid {
    gap: 14px;
  }
}
</style>
