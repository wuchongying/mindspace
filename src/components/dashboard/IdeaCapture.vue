<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SectionHeader from '@/components/SectionHeader.vue'
import { formatNoteTime } from '@/utils/date'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'

/** Phase 5: the phase-1 quick-capture widget keeps its exact layout but now
 *  writes REAL persisted ideas and lists the three newest ones from the store. */
const workspace = useWorkspaceStore()
const ui = useUiStore()

const draft = ref('')
const canSubmit = computed(() => draft.value.trim().length > 0)

function submit() {
  if (!workspace.addIdea(draft.value)) return
  draft.value = ''
  ui.notify('灵感已记录，可在灵感页补充分类与标签')
}
</script>

<template>
  <section id="idea-capture" class="panel card" aria-labelledby="ideas-title">
    <SectionHeader
      index="04"
      eyebrow="QUICK CAPTURE"
      title="灵感速记"
      title-id="ideas-title"
      to="/ideas"
      link-text="全部灵感"
    />

    <div class="idea">
      <label class="sr-only" for="idea-input">记录一条灵感</label>
      <textarea
        id="idea-input"
        v-model="draft"
        class="field idea__input"
        rows="3"
        maxlength="200"
        placeholder="此刻想到了什么？先记下来……"
        @keydown.ctrl.enter.prevent="submit"
        @keydown.meta.enter.prevent="submit"
      ></textarea>

      <div class="idea__actions">
        <span class="idea__hint">⌘ / Ctrl + Enter 快速记录</span>
        <button class="btn btn--primary" type="button" :disabled="!canSubmit" @click="submit">
          <AppIcon name="spark" :size="15" />
          记录灵感
        </button>
      </div>

      <div class="idea__recent">
        <div class="eyebrow">RECENTLY CAPTURED · {{ workspace.totalIdeaCount }} 条灵感</div>
        <ul v-if="workspace.recentIdeas.length" class="idea__list">
          <li v-for="item in workspace.recentIdeas" :key="item.idea.id" class="idea__item">
            <span class="idea__bullet"></span>
            <RouterLink :to="`/ideas/${item.idea.id}`" class="idea__link">
              {{ item.idea.title }}
            </RouterLink>
            <span class="idea__time">{{ formatNoteTime(item.idea.createdAt) }}</span>
          </li>
        </ul>
        <p v-else class="idea__none">还没有灵感，先记下第一个想法吧。</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.panel {
  display: flex;
  flex-direction: column;
  padding: 22px 24px 20px;
  scroll-margin-top: 92px;
}
.idea {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding-top: 20px;
}
.idea__input {
  min-height: 92px;
}
.idea__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}
.idea__hint {
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.idea__recent {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.idea__recent .eyebrow {
  color: var(--ink-4);
}
.idea__list {
  margin-top: 10px;
}
.idea__item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 0;
}
.idea__bullet {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--coral);
}
.idea__link {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.65;
  color: var(--ink-2);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.2s var(--ease);
}
.idea__link:hover {
  color: var(--brand);
}
.idea__time {
  flex-shrink: 0;
  margin-top: 3px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-4);
  font-variant-numeric: tabular-nums;
}
.idea__none {
  margin-top: 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-4);
}

@media (max-width: 520px) {
  .panel {
    padding: 20px 18px 18px;
  }
  .idea__hint {
    display: none;
  }
  .idea__actions {
    justify-content: flex-end;
  }
}
</style>
