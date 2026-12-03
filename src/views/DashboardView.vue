<script setup lang="ts">
import WelcomeSection from '@/components/dashboard/WelcomeSection.vue'
import StatsOverview from '@/components/dashboard/StatsOverview.vue'
import TodayFocus from '@/components/dashboard/TodayFocus.vue'
import RecentNotes from '@/components/dashboard/RecentNotes.vue'
import ProjectProgress from '@/components/dashboard/ProjectProgress.vue'
import IdeaCapture from '@/components/dashboard/IdeaCapture.vue'
</script>

<template>
  <div class="dashboard">
    <WelcomeSection />
    <StatsOverview />

    <div class="dashboard__grid">
      <TodayFocus />
      <RecentNotes />
      <ProjectProgress />
      <IdeaCapture />
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.dashboard__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.32fr) minmax(0, 1fr);
  gap: 20px;
  align-items: stretch;
}
.dashboard__grid > * {
  min-width: 0;
}

@media (max-width: 820px) {
  .dashboard__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 520px) {
  .dashboard {
    gap: 14px;
  }
  .dashboard__grid {
    gap: 14px;
  }
}
</style>
