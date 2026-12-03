<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()

/** Stat cards are real navigation entry points: the number is a summary, and
 *  clicking it must land on the module that owns the underlying records. */
function targetFor(key: string): RouteLocationRaw {
  if (key === 'projects') return '/projects'
  if (key === 'completed') return { path: '/tasks', query: { status: 'completed' } }
  return '/tasks'
}
</script>

<template>
  <section class="stats" aria-label="数据概览">
    <RouterLink
      v-for="stat in workspace.stats"
      :key="stat.key"
      :to="targetFor(stat.key)"
      class="stat card"
      :style="{ '--tone': `var(--${stat.tone})` }"
      :aria-label="`查看${stat.label}，当前 ${stat.value} 项`"
    >
      <div class="stat__top">
        <div class="stat__heading">
          <div class="eyebrow stat__eyebrow">{{ stat.eyebrow }}</div>
          <h3 class="stat__label">{{ stat.label }}</h3>
        </div>
        <div class="icon-tile" :class="`icon-tile--${stat.tone}`">
          <AppIcon :name="stat.icon" :size="18" />
        </div>
      </div>
      <div class="stat__value">
        {{ stat.value }}<span class="stat__unit">项</span>
      </div>
      <div class="stat__hint">
        <span class="stat__hint-dot"></span>
        {{ stat.hint }}
      </div>
    </RouterLink>
  </section>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.stat {
  display: block;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  padding: 20px 22px 18px;
  transition: box-shadow 0.25s var(--ease), transform 0.25s var(--ease-pop);
}
.stat:focus-visible {
  outline: 3px solid var(--brand-tint);
  outline-offset: 2px;
}
.stat:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-4px);
}
.stat__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.stat__heading {
  min-width: 0;
}
.stat__label {
  margin-top: 8px;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.stat__value {
  margin-top: 18px;
  font-family: var(--font-latin);
  font-size: 44px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.stat__unit {
  margin-left: 7px;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--ink-4);
}
.stat__hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 15px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.stat__hint-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--tone, var(--brand));
  flex-shrink: 0;
}

@media (max-width: 720px) {
  .stats {
    gap: 10px;
  }
  .stat {
    padding: 15px 12px 14px;
  }
  .stat__eyebrow,
  .stat__hint {
    display: none;
  }
  .stat__label {
    margin-top: 0;
    font-size: 12px;
  }
  .icon-tile {
    width: 28px;
    height: 28px;
    border-radius: 9px;
  }
  .icon-tile :deep(svg) {
    width: 15px;
    height: 15px;
  }
  .stat__value {
    margin-top: 14px;
    font-size: 30px;
  }
  .stat__unit {
    font-size: 11px;
    margin-left: 4px;
  }
}
</style>
