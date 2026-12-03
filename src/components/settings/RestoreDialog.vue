<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import type { BackupInspection } from '@/utils/backup'

const props = defineProps<{
  open: boolean
  inspection: BackupInspection | null
  busy: boolean
  stage: string
  percent: number
}>()

const emit = defineEmits<{ cancel: []; confirm: [] }>()

function formatTime(value: string | undefined): string {
  if (!value || Number.isNaN(Date.parse(value))) return '未知'
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

const counts = computed(() => props.inspection?.counts ?? null)
const rows = computed(() => {
  const c = counts.value
  if (!c) return []
  return [
    { label: '任务', value: c.tasks },
    { label: '项目', value: c.projects },
    { label: '笔记', value: c.notes },
    { label: '灵感', value: c.ideas },
    { label: '分类', value: c.noteCategories + c.ideaCategories },
    { label: '标签', value: c.tags },
    { label: '图片资源', value: c.images },
  ]
})
const canConfirm = computed(() => props.inspection?.ok === true && !props.busy)
</script>

<template>
  <Transition name="fade">
    <div v-if="open && inspection" class="modal-backdrop" @click.self="!busy && emit('cancel')">
      <div class="restore" role="dialog" aria-modal="true" aria-labelledby="restore-title">
        <div class="restore__head">
          <div>
            <div class="eyebrow">RESTORE / FULL REPLACE</div>
            <h2 id="restore-title" class="restore__title">确认恢复这份备份？</h2>
          </div>
          <button class="restore__close" type="button" aria-label="关闭" :disabled="busy" @click="emit('cancel')">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <div class="restore__body">
          <div class="restore__file">
            <span class="icon-tile icon-tile--brand"><AppIcon name="folder" :size="18" /></span>
            <div>
              <strong>{{ inspection.filename }}</strong>
              <span>{{ formatSize(inspection.fileSize) }} · 导出于 {{ formatTime(inspection.manifest?.exportedAt) }}</span>
            </div>
            <span class="tag" :class="inspection.ok ? 'tag--done' : 'tag--high'">
              {{ inspection.ok ? '校验通过' : '校验失败' }}
            </span>
          </div>

          <dl v-if="inspection.manifest" class="restore__meta">
            <div><dt>应用版本</dt><dd>v{{ inspection.manifest.appVersion }}</dd></div>
            <div><dt>备份版本 / 格式</dt><dd>{{ inspection.manifest.backupVersion }} / {{ inspection.manifest.dataFormatVersion }}</dd></div>
            <div><dt>导出来源</dt><dd>{{ inspection.manifest.origin || '未知' }}</dd></div>
            <div><dt>数据校验值</dt><dd>{{ inspection.manifest.dataChecksum || '—' }}</dd></div>
          </dl>

          <template v-if="rows.length">
            <div class="eyebrow restore__section-label">预计恢复的数据数量</div>
            <div class="restore__counts">
              <div v-for="row in rows" :key="row.label" class="restore__count">
                <span>{{ row.label }}</span>
                <strong>{{ row.value }}</strong>
              </div>
            </div>
          </template>

          <div v-if="inspection.errors.length" class="restore__alert restore__alert--error">
            <AppIcon name="alert" :size="15" />
            <div>
              <strong>备份无法导入</strong>
              <ul>
                <li v-for="(message, index) in inspection.errors.slice(0, 6)" :key="index">{{ message }}</li>
              </ul>
            </div>
          </div>

          <div v-if="inspection.warnings.length" class="restore__alert restore__alert--warn">
            <AppIcon name="alert" :size="15" />
            <div>
              <strong>需要留意</strong>
              <ul>
                <li v-for="(message, index) in inspection.warnings" :key="index">{{ message }}</li>
              </ul>
            </div>
          </div>

          <div v-if="inspection.ok" class="restore__danger">
            <strong>这是「完整替换」操作</strong>
            <p>
              当前环境的全部任务、项目、笔记、灵感、分类、界面偏好和图片资源都会被备份内容覆盖，
              不会与现有数据合并。恢复前系统会自动下载一份当前数据的临时备份；
              若恢复过程中发生异常，会自动回滚到恢复前状态。
            </p>
          </div>

          <div v-if="busy" class="restore__progress" role="status" aria-live="polite">
            <div class="restore__progress-top">
              <span>{{ stage || '正在恢复…' }}</span>
              <strong>{{ percent }}%</strong>
            </div>
            <div class="restore__track"><div class="restore__fill" :style="{ width: `${percent}%` }"></div></div>
          </div>
        </div>

        <div class="restore__footer">
          <button class="btn btn--quiet" type="button" :disabled="busy" @click="emit('cancel')">
            {{ inspection.ok ? '取消' : '关闭' }}
          </button>
          <button
            v-if="inspection.ok"
            class="btn btn--danger"
            type="button"
            :disabled="!canConfirm"
            @click="emit('confirm')"
          >
            <AppIcon name="inbox" :size="15" />
            {{ busy ? '正在恢复…' : '确认完整替换' }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 96;
  display: grid;
  place-items: center;
  padding: 22px;
  background: rgba(20, 38, 78, 0.34);
  overflow-y: auto;
}
.restore {
  width: min(100%, 640px);
  max-height: min(90vh, 860px);
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  overflow: hidden;
}
.restore__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px 26px 18px;
  border-bottom: 1px solid var(--line);
}
.restore__title {
  margin-top: 9px;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.015em;
}
.restore__close {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: var(--ink-3);
}
.restore__close:hover {
  background: var(--paper-deep);
  color: var(--ink);
}
.restore__body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 26px 22px;
}
.restore__file {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 15px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.restore__file > div {
  flex: 1;
  min-width: 0;
}
.restore__file strong {
  display: block;
  font-size: 13px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.restore__file span:not(.icon-tile):not(.tag) {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: var(--ink-3);
}
.restore__meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 20px;
  margin: 18px 0 0;
}
.restore__meta div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.restore__meta dt {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
}
.restore__meta dd {
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.restore__section-label {
  margin: 20px 0 10px;
}
.restore__counts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.restore__count {
  padding: 9px 11px;
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.restore__count span {
  display: block;
  font-size: 10.5px;
  color: var(--ink-3);
}
.restore__count strong {
  display: block;
  margin-top: 2px;
  font-size: 17px;
  font-weight: 800;
}
.restore__alert {
  display: flex;
  gap: 10px;
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: var(--r-md);
}
.restore__alert svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.restore__alert strong {
  display: block;
  font-size: 12px;
  font-weight: 800;
}
.restore__alert ul {
  margin-top: 5px;
  display: grid;
  gap: 3px;
  font-size: 11.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.restore__alert--error {
  background: var(--coral-soft);
  color: var(--coral-deep);
}
.restore__alert--warn {
  background: var(--amber-soft);
  color: var(--amber-deep);
}
.restore__danger {
  margin-top: 16px;
  padding: 13px 15px;
  border-radius: var(--r-md);
  border: 1px solid #f4d6cd;
  background: #fff8f6;
}
.restore__danger strong {
  font-size: 12px;
  font-weight: 800;
  color: var(--coral-deep);
}
.restore__danger p {
  margin-top: 6px;
  font-size: 11.5px;
  line-height: 1.8;
  color: var(--ink-2);
}
.restore__progress {
  margin-top: 16px;
}
.restore__progress-top {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--brand-deep);
}
.restore__track {
  height: 7px;
  margin-top: 8px;
  border-radius: 999px;
  background: var(--brand-tint);
  overflow: hidden;
}
.restore__fill {
  height: 100%;
  background: var(--brand);
  border-radius: 999px;
  transition: width 0.24s var(--ease);
}
.restore__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 26px 20px;
  border-top: 1px solid var(--line);
  background: var(--surface);
}
@media (max-width: 620px) {
  .modal-backdrop {
    padding: 12px;
    align-items: end;
  }
  .restore {
    max-height: 94vh;
    border-radius: 20px;
  }
  .restore__head,
  .restore__body,
  .restore__footer {
    padding-left: 18px;
    padding-right: 18px;
  }
  .restore__meta {
    grid-template-columns: minmax(0, 1fr);
  }
  .restore__counts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .restore__footer .btn {
    flex: 1;
  }
}
</style>
