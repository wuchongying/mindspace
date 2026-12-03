<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import HeroVisual from '@/components/HeroVisual.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()

const now = new Date()
const weekdaysZh = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const weekdaysEn = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const monthsEn = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
]

const day = computed(() => String(now.getDate()).padStart(2, '0'))
const dateLine = computed(
  () => `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${weekdaysZh[now.getDay()]}`,
)
const greetingText = computed(() => {
  const hour = now.getHours()
  if (hour < 11) return '早上好，今天也有新的进展。'
  if (hour < 18) return '下午好，今天也有新的进展。'
  return '晚上好，今天也有新的进展。'
})
</script>

<template>
  <section class="welcome card" aria-labelledby="welcome-title">
    <div class="welcome__main">
      <div class="welcome__eyebrow">
        <span class="rule-accent"></span>
        <span class="eyebrow">A CLEAR SPACE FOR YOUR IDEAS AND WORK.</span>
      </div>

      <h1 id="welcome-title" class="welcome__title">
        让今天的工作，<br /><span class="welcome__title-accent">更有条理。</span>
      </h1>

      <p class="welcome__greeting">
        <span class="dot"></span>
        {{ greetingText }}
      </p>
      <p class="welcome__date">{{ dateLine }}</p>

      <div class="welcome__actions">
        <button class="btn btn--primary" @click="ui.openQuickAdd()">
          <AppIcon name="plus" :size="15" />
          快速新增任务
        </button>
        <a class="text-link welcome__jump" href="#today-focus">
          查看今日重点
          <AppIcon name="arrow-right" :size="14" />
        </a>
      </div>
    </div>

    <!-- Swappable visual slot — see HeroVisual.vue for the extension contract -->
    <HeroVisual :day="day" :month="monthsEn[now.getMonth()]" :weekday="weekdaysEn[now.getDay()]" />
  </section>
</template>

<style scoped>
.welcome {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 238px;
  gap: 36px;
  padding: 34px 36px;
}
.welcome__main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.welcome__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
}
.welcome__title {
  margin-top: 22px;
  font-size: clamp(32px, 3.1vw, 44px);
  font-weight: 800;
  line-height: 1.34;
  letter-spacing: -0.035em;
  color: var(--ink);
}
.welcome__title-accent {
  color: var(--brand);
}
.welcome__greeting {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 24px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-2);
}
.welcome__greeting .dot {
  width: 8px;
  height: 8px;
  color: var(--mint);
}
.welcome__date {
  margin-top: 7px;
  padding-left: 18px;
  font-size: 12px;
  color: var(--ink-3);
}
.welcome__actions {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
  margin-top: 26px;
}
.welcome__jump {
  font-size: 12.5px;
}

@media (max-width: 1100px) {
  .welcome {
    grid-template-columns: minmax(0, 1fr) 210px;
    gap: 26px;
    padding: 30px 30px;
  }
  .welcome__title {
    font-size: clamp(30px, 3.4vw, 38px);
  }
}
@media (max-width: 860px) {
  .welcome {
    grid-template-columns: 1fr;
    gap: 24px;
    padding: 28px 26px 26px;
  }
  .welcome__title {
    font-size: clamp(30px, 6vw, 40px);
  }
}
@media (max-width: 520px) {
  .welcome {
    padding: 24px 20px 20px;
  }
  .welcome__eyebrow .eyebrow {
    font-size: 9px;
    letter-spacing: 0.12em;
  }
  .welcome__title {
    margin-top: 18px;
    font-size: 30px;
    line-height: 1.4;
  }
  .welcome__greeting {
    margin-top: 20px;
    font-size: 13px;
  }
  .welcome__actions {
    gap: 16px;
    margin-top: 22px;
  }
}
</style>
