<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { IntegrityReport } from '@/utils/integrity'

const props = defineProps<{
  report: IntegrityReport | null
  busy: boolean
  orphanCount: number
}>()

const emit = defineEmits<{
  check: []
  repair: []
  'clear-orphans': []
  'clear-caches': []
}>()

const severityLabels = {
  repairable: { text: '可安全修复', cls: 'tag--low' },
  warning: { text: '需要注意', cls: 'tag--medium' },
  error: { text: '无法自动处理', cls: 'tag--high' },
} as const

const summary = computed(() => {
  if (!props.report) return null
  return [
    { label: '可修复', value: props.report.repairableCount },
    { label: '提醒', value: props.report.warningCount },
    { label: '异常', value: props.report.errorCount },
  ]
})
</script>

<template>
  <section class="integrity card" aria-label="数据一致性检查">
    <div class="panel-head">
      <div>
        <div class="eyebrow">DATA CONSISTENCY</div>
        <h2 class="panel-head__title">数据一致性检查</h2>
      </div>
      <button class="btn btn--quiet btn--sm" type="button" :disabled="busy" @click="emit('check')">
        <AppIcon name="check" :size="14" />
        运行检查
      </button>
    </div>

    <p class="integrity__intro">
      检查任务与项目、笔记与项目、灵感与任务、笔记与图片的关联关系，以及重复 ID 和关键字段。
      检查本身不会修改任何数据，也不会为了「整洁」删除用户记录。
    </p>

    <div v-if="!report" class="integrity__empty">
      <span class="icon-tile icon-tile--sky"><AppIcon name="search" :size="18" /></span>
      <div>
        <strong>尚未运行检查</strong>
        <p>点击「运行检查」查看当前数据的关联状态。</p>
      </div>
    </div>

    <template v-else>
      <div class="integrity__summary">
        <div v-for="item in summary" :key="item.label" class="integrity__stat">
          <span>{{ item.label }}</span>
          <strong :class="{ 'is-alert': item.value > 0 && item.label !== '可修复' }">{{ item.value }}</strong>
        </div>
        <span class="integrity__time">检查于 {{ new Date(report.checkedAt).toLocaleTimeString('zh-CN') }}</span>
      </div>

      <div v-if="report.ok" class="integrity__all-good">
        <AppIcon name="check" :size="16" />
        所有关联关系与图片资源均正常，未发现重复 ID 或缺失字段。
      </div>

      <ul v-else class="integrity__issues">
        <li v-for="issue in report.issues" :key="issue.code" class="integrity__issue">
          <span class="integrity__issue-top">
            <strong>{{ issue.label }}</strong>
            <span class="tag" :class="severityLabels[issue.severity].cls">
              {{ severityLabels[issue.severity].text }} · {{ issue.count }}
            </span>
          </span>
          <p>{{ issue.detail }}</p>
        </li>
      </ul>

      <div class="integrity__actions">
        <button
          class="btn btn--primary btn--sm"
          type="button"
          :disabled="busy || report.repairableCount === 0"
          @click="emit('repair')"
        >
          <AppIcon name="check" :size="14" />
          修复可安全修复项
        </button>
        <button
          class="btn btn--quiet btn--sm"
          type="button"
          :disabled="busy || orphanCount === 0"
          @click="emit('clear-orphans')"
        >
          <AppIcon name="image" :size="14" />
          清理无引用图片（{{ orphanCount }}）
        </button>
        <button class="btn btn--quiet btn--sm" type="button" :disabled="busy" @click="emit('clear-caches')">
          <AppIcon name="spark" :size="14" />
          清理无效缓存
        </button>
      </div>
      <p class="integrity__note">
        「修复」只清空失效的关联 ID 并重新同步本地存储，不删除任何任务、项目、笔记、灵感或图片。
        「清理无效缓存」只释放运行时对象 URL 与空白草稿，业务数据不受影响。
      </p>
    </template>
  </section>
</template>

<style scoped>
.integrity {
  padding: 24px 28px 26px;
}
.panel-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 17px;
  border-bottom: 1px solid var(--line);
}
.panel-head__title {
  margin-top: 8px;
  font-size: 17px;
  font-weight: 700;
}
.btn--sm {
  height: 34px;
  padding: 0 13px;
  font-size: 12px;
}
.integrity__intro {
  margin-top: 16px;
  font-size: 12.5px;
  line-height: 1.85;
  color: var(--ink-2);
}
.integrity__empty {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-top: 18px;
  padding: 18px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px dashed var(--line-strong);
}
.integrity__empty strong {
  font-size: 13px;
  font-weight: 700;
}
.integrity__empty p {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--ink-3);
}
.integrity__summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}
.integrity__stat {
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 8px 14px;
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.integrity__stat span {
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-3);
}
.integrity__stat strong {
  font-family: var(--font-latin);
  font-size: 17px;
  font-weight: 800;
}
.integrity__stat strong.is-alert {
  color: var(--coral-deep);
}
.integrity__time {
  margin-left: auto;
  font-size: 11px;
  color: var(--ink-4);
}
.integrity__all-good {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 16px;
  padding: 13px 15px;
  border-radius: var(--r-md);
  background: var(--mint-soft);
  color: var(--mint-deep);
  font-size: 12px;
  font-weight: 700;
}
.integrity__issues {
  display: grid;
  gap: 10px;
  margin-top: 16px;
}
.integrity__issue {
  padding: 13px 15px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.integrity__issue-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.integrity__issue strong {
  font-size: 12.5px;
  font-weight: 700;
}
.integrity__issue p {
  margin-top: 7px;
  font-size: 11.5px;
  line-height: 1.75;
  color: var(--ink-2);
}
.integrity__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 18px;
}
.integrity__note {
  margin-top: 12px;
  font-size: 11px;
  line-height: 1.75;
  color: var(--ink-3);
}
@media (max-width: 620px) {
  .integrity {
    padding: 20px 18px 22px;
  }
  .integrity__time {
    margin-left: 0;
  }
  .integrity__actions .btn {
    flex: 1 1 100%;
  }
}
</style>
