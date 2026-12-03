<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import IdeaFormDialog from '@/components/ideas/IdeaFormDialog.vue'
import IdeaConvertDialog from '@/components/ideas/IdeaConvertDialog.vue'
import { ideaStatusLabels } from '@/config/ideas'
import { priorityShortLabels, statusLabels } from '@/config/tasks'
import { dueHint, formatDateTime } from '@/utils/date'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const ui = useUiStore()

const ideaId = computed(() => String(route.params.id ?? ''))
const summary = computed(() => workspace.getIdeaSummary(ideaId.value))

const deleting = ref(false)
const formOpen = ref(false)
const convertOpen = ref(false)
const convertForce = ref(false)

const isConverted = computed(() => summary.value?.idea.status === 'converted')

function confirmDelete() {
  const ok = workspace.deleteIdea(ideaId.value)
  deleting.value = false
  ui.notify(ok ? '灵感已删除' : '删除失败，灵感可能已被移除', ok ? 'success' : 'error')
  if (ok) void router.push('/ideas')
}

function onFavorite() {
  const idea = workspace.getIdeaById(ideaId.value)
  if (!workspace.toggleIdeaFavorite(ideaId.value)) {
    ui.notify('操作失败，请重试', 'error')
    return
  }
  ui.notify(idea?.isFavorite ? '已加入收藏' : '已取消收藏')
}

function unlinkProject() {
  if (!workspace.unlinkIdeaFromProject(ideaId.value)) {
    ui.notify('解除关联失败，请重试', 'error')
    return
  }
  ui.notify('已解除项目关联，灵感已保留')
}

function openConvert(force: boolean) {
  convertForce.value = force
  convertOpen.value = true
}
</script>

<template>
  <div v-if="summary" class="detail">
    <RouterLink to="/ideas" class="detail__back">
      <AppIcon name="chevron-left" :size="15" />
      返回灵感列表
    </RouterLink>

    <!-- 1. Header + meta -->
    <section class="detail-hero card">
      <div class="detail-hero__top">
        <div class="detail-hero__text">
          <div class="detail-hero__eyebrow">
            <span class="rule-accent"></span>
            <span class="eyebrow">IDEA DETAIL / {{ summary.categoryName }}</span>
          </div>
          <h1 class="detail-hero__title">{{ summary.idea.title }}</h1>

          <div class="detail-hero__badges">
            <span class="tag tag--progress">{{ summary.categoryName }}</span>
            <span
              class="tag"
              :class="isConverted ? 'tag--done' : 'tag--neutral'"
            >
              <AppIcon :name="isConverted ? 'check' : 'spark'" :size="12" />
              {{ ideaStatusLabels[summary.idea.status] }}
            </span>
            <span v-if="summary.idea.isFavorite" class="tag tag--medium">
              <AppIcon name="star" :size="12" /> 收藏
            </span>
          </div>

          <div v-if="summary.idea.tags.length" class="detail-hero__tags">
            <span v-for="item in summary.idea.tags" :key="item" class="detail-tag">
              <AppIcon name="tag" :size="11" />{{ item }}
            </span>
          </div>

          <p class="detail-hero__time">
            创建于 {{ formatDateTime(summary.idea.createdAt) }} · 更新于 {{ formatDateTime(summary.idea.updatedAt) }}
          </p>
        </div>

        <aside class="detail-meta">
          <div class="eyebrow">LINKED PROJECT</div>
          <template v-if="summary.projectName && summary.idea.projectId">
            <RouterLink :to="`/projects/${summary.idea.projectId}`" class="detail-meta__project">
              <span class="icon-tile icon-tile--brand"><AppIcon name="layers" :size="15" /></span>
              <span class="detail-meta__project-name">{{ summary.projectName }}</span>
              <AppIcon name="arrow-up-right" :size="14" />
            </RouterLink>
            <button class="detail-meta__unlink" type="button" @click="unlinkProject">
              <AppIcon name="unlink" :size="13" />
              解除关联（保留灵感）
            </button>
          </template>
          <div v-else class="detail-meta__none">
            <AppIcon name="link" :size="14" />
            未关联项目
          </div>
        </aside>
      </div>

      <div class="detail-hero__actions">
        <button
          v-if="!isConverted"
          class="btn btn--primary"
          type="button"
          @click="openConvert(false)"
        >
          <AppIcon name="tasks" :size="15" />
          转为任务
        </button>
        <template v-else>
          <RouterLink to="/tasks" class="btn btn--quiet">
            <AppIcon name="tasks" :size="15" />
            查看任务
          </RouterLink>
          <button class="btn btn--quiet" type="button" @click="openConvert(true)">
            <AppIcon name="redo" :size="15" />
            重新转化
          </button>
        </template>
        <button class="btn btn--quiet" type="button" @click="formOpen = true">
          <AppIcon name="edit" :size="15" />
          编辑灵感
        </button>
        <button
          class="btn btn--quiet detail-action"
          :class="{ 'is-on': summary.idea.isFavorite }"
          type="button"
          @click="onFavorite"
        >
          <AppIcon name="star" :size="15" />
          {{ summary.idea.isFavorite ? '取消收藏' : '收藏' }}
        </button>
        <button class="btn btn--quiet detail-hero__delete" type="button" @click="deleting = true">
          <AppIcon name="trash" :size="15" />
          删除灵感
        </button>
      </div>
    </section>

    <!-- 2. Conversion state -->
    <section class="convert-card card" aria-label="转化状态">
      <div class="convert-card__head">
        <span class="icon-tile" :class="isConverted ? 'icon-tile--mint' : 'icon-tile--amber'">
          <AppIcon :name="isConverted ? 'check' : 'spark'" :size="18" />
        </span>
        <div>
          <div class="eyebrow">CONVERSION</div>
          <h2 class="convert-card__title">
            {{ isConverted ? '已转化为任务' : '还未转化为任务' }}
          </h2>
        </div>
      </div>

      <template v-if="summary.convertedTask">
        <div class="convert-card__task">
          <span class="convert-card__task-name">{{ summary.convertedTask.title }}</span>
          <span class="tag" :class="summary.convertedTask.status === 'completed' ? 'tag--done' : 'tag--progress'">
            {{ statusLabels[summary.convertedTask.status] }}
          </span>
          <span class="tag" :class="`tag--${summary.convertedTask.priority}`">
            {{ priorityShortLabels[summary.convertedTask.priority] }}优先级
          </span>
          <span class="convert-card__due">
            <AppIcon name="calendar" :size="13" />
            {{ dueHint(summary.convertedTask.dueDate, summary.convertedTask.status) }}
          </span>
        </div>
        <p class="convert-card__note">原灵感完整保留。如需再建一条任务，请使用上方「重新转化」。</p>
      </template>
      <template v-else-if="isConverted">
        <p class="convert-card__missing">
          <AppIcon name="alert" :size="14" />
          关联的任务已被删除。灵感仍保留，可通过「重新转化」新建一条任务。
        </p>
      </template>
      <template v-else>
        <p class="convert-card__note">
          点击「转为任务」即可创建一条真实任务，标题和内容会自动带入。转化后灵感不会消失。
        </p>
      </template>
    </section>

    <!-- 3. Full body -->
    <section class="detail-body card" aria-label="灵感正文">
      <header class="detail-body__head">
        <div class="eyebrow">CONTENT</div>
        <h2 class="detail-body__title">灵感内容</h2>
      </header>
      <div class="detail-body__content">{{ summary.idea.content }}</div>
    </section>

    <IdeaFormDialog
      :open="formOpen"
      :idea-id="ideaId"
      @close="formOpen = false"
    />
    <IdeaConvertDialog
      :open="convertOpen"
      :idea-id="ideaId"
      :force="convertForce"
      @close="convertOpen = false"
    />
    <ConfirmDialog
      :open="deleting"
      :task-title="summary.idea.title"
      title="删除这条灵感？"
      :description="`「${summary.idea.title}」将被永久移除，删除后无法恢复。由它转化出的任务不会被删除。`"
      confirm-label="确认删除灵感"
      @cancel="deleting = false"
      @confirm="confirmDelete"
    />
  </div>

  <!-- Unknown / removed idea id -->
  <div v-else class="detail-missing card">
    <span class="icon-tile icon-tile--coral"><AppIcon name="alert" :size="22" /></span>
    <h1>灵感不存在</h1>
    <p>这条灵感可能已被删除，或链接已失效。</p>
    <RouterLink to="/ideas" class="btn btn--primary">
      <AppIcon name="chevron-left" :size="15" />
      返回灵感列表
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

/* Conversion state */
.convert-card {
  padding: 20px 30px 22px;
}
.convert-card__head {
  display: flex;
  align-items: center;
  gap: 13px;
}
.convert-card__title {
  margin-top: 4px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.015em;
}
.convert-card__task {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 16px;
  padding: 13px 15px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.convert-card__task-name {
  flex: 1 1 200px;
  min-width: 0;
  font-size: 13px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.convert-card__due {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.convert-card__note {
  margin-top: 12px;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--ink-3);
}
.convert-card__missing {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding: 11px 13px;
  border-radius: var(--r-sm);
  background: var(--amber-soft);
  color: var(--amber-deep);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.6;
}
.convert-card__missing svg {
  flex-shrink: 0;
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
  font-size: 14px;
  line-height: 1.9;
  color: var(--ink-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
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
  .convert-card {
    padding: 18px 18px 20px;
  }
  .detail-body__head {
    padding: 18px 18px 16px;
  }
  .detail-body__content {
    padding: 22px 18px 30px;
    font-size: 13.5px;
  }
}
</style>
