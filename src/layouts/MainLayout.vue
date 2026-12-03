<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import SideNav from '@/components/SideNav.vue'
import TopBar from '@/components/TopBar.vue'
import QuickAddDialog from '@/components/QuickAddDialog.vue'
import ToastMessage from '@/components/ToastMessage.vue'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()

watch(
  () => route.fullPath,
  () => ui.closeSidebar(),
)
</script>

<template>
  <div class="shell">
    <SideNav />

    <Transition name="fade">
      <div v-if="ui.sidebarOpen" class="shell__backdrop" @click="ui.closeSidebar()" />
    </Transition>

    <div class="shell__main">
      <TopBar />
      <main class="shell__content">
        <RouterView v-slot="{ Component, route: currentRoute }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="currentRoute.path" />
          </Transition>
        </RouterView>
      </main>
      <footer class="shell__footer">
        <span class="eyebrow">MINDSPACE · PERSONAL WORKSPACE</span>
        <span class="shell__footer-note">让每天的工作，更有条理。</span>
      </footer>
    </div>

    <QuickAddDialog />
    <ToastMessage />
  </div>
</template>

<style scoped>
.shell {
  min-height: 100vh;
}
.shell__main {
  min-height: 100vh;
  margin-left: var(--sidebar-w);
  display: flex;
  flex-direction: column;
}
.shell__content {
  flex: 1;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
  padding: 32px 44px 52px;
}
.shell__footer {
  max-width: var(--content-max);
  width: 100%;
  margin: 0 auto;
  padding: 18px 44px 26px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-top: 1px solid var(--line);
}
.shell__footer-note {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-4);
}
.shell__backdrop {
  position: fixed;
  inset: 0;
  z-index: 35;
  background: rgba(20, 38, 78, 0.32);
}

@media (min-width: 1025px) {
  .shell__backdrop {
    display: none;
  }
}
@media (max-width: 1024px) {
  .shell__main {
    margin-left: 0;
  }
  .shell__content {
    padding: 28px 28px 44px;
  }
  .shell__footer {
    padding: 16px 28px 24px;
  }
}
@media (max-width: 720px) {
  .shell__content {
    padding: 20px 16px 36px;
  }
  .shell__footer {
    padding: 16px 16px 22px;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
}
</style>
