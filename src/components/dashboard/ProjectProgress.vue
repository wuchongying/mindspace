<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import SectionHeader from '@/components/SectionHeader.vue'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()

/** Phase 3: real project data with the SAME derived progress used by /projects
 *  and /projects/:id. The first three keep the original dashboard proportions. */
const dashboardProjects = computed(() => workspace.projectSummaries.slice(0, 3))
</script>

<template>
  <section id="projects" class="panel card" aria-labelledby="projects-title">
    <SectionHeader
      index="03"
      eyebrow="PROJECT PROGRESS"
      title="项目进度"
      title-id="projects-title"
      to="/projects"
    />

    <ul v-if="dashboardProjects.length" class="project-list">
      <li
        v-for="item in dashboardProjects"
        :key="item.project.id"
        class="project-row"
        :style="{ '--tone': `var(--${item.project.tone})` }"
      >
        <RouterLink :to="`/projects/${item.project.id}`" class="project-row__link">
          <div class="project-row__head">
            <div class="project-row__text">
              <p class="project-row__name">{{ item.project.name }}</p>
              <p class="project-row__desc">{{ item.project.description || '暂无项目描述' }}</p>
            </div>
            <div class="project-row__pct">
              {{ item.progress }}<small>%</small>
            </div>
          </div>
          <div
            class="track"
            role="progressbar"
            :aria-valuenow="item.progress"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="`${item.project.name} 当前进度`"
          >
            <div class="track__fill" :style="{ width: `${item.progress}%` }"></div>
          </div>
        </RouterLink>
      </li>
    </ul>

    <div v-else class="projects-empty">
      <span class="icon-tile icon-tile--violet projects-empty__icon">
        <AppIcon name="layers" :size="20" />
      </span>
      <p class="projects-empty__title">还没有项目</p>
      <p class="projects-empty__desc">创建第一个项目，就能把相关任务与进度收拢到一起。</p>
      <RouterLink to="/projects" class="text-link">
        去创建项目 <AppIcon name="arrow-right" :size="13" />
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  padding: 22px 24px 20px;
}
.project-list {
  margin-top: 6px;
}
.project-row {
  padding: 17px 2px 16px;
  border-bottom: 1px solid var(--line-soft);
}
.project-row:last-child {
  border-bottom: 0;
}
.project-row__link {
  display: block;
}
.project-row__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.project-row__text {
  min-width: 0;
}
.project-row__name {
  font-size: 13.5px;
  font-weight: 700;
  transition: color 0.2s var(--ease);
}
.project-row__link:hover .project-row__name {
  color: var(--brand);
}
.project-row__desc {
  margin-top: 5px;
  font-size: 11.5px;
  color: var(--ink-3);
  line-height: 1.55;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.project-row__pct {
  flex-shrink: 0;
  font-family: var(--font-latin);
  font-size: 20px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--tone, var(--brand));
}
.project-row__pct small {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-4);
}
.track {
  height: 7px;
  margin-top: 13px;
  border-radius: 999px;
  background: var(--paper-deep);
  overflow: hidden;
}
.track__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--tone, var(--brand));
  transition: width 0.5s var(--ease);
}
.projects-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 30px 12px 26px;
  text-align: center;
}
.projects-empty__icon {
  width: 44px;
  height: 44px;
  border-radius: 15px;
  margin-bottom: 4px;
}
.projects-empty__title {
  font-size: 14px;
  font-weight: 700;
}
.projects-empty__desc {
  max-width: 260px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-3);
}

@media (max-width: 520px) {
  .panel {
    padding: 20px 18px 18px;
  }
  .project-row {
    padding: 15px 2px;
  }
}
</style>
