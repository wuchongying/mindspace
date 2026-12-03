<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import ConfirmDialog from '@/components/tasks/ConfirmDialog.vue'
import SettingsHeader from '@/components/settings/SettingsHeader.vue'
import DataOverview from '@/components/settings/DataOverview.vue'
import BackupPanel from '@/components/settings/BackupPanel.vue'
import RestoreDialog from '@/components/settings/RestoreDialog.vue'
import IntegrityPanel from '@/components/settings/IntegrityPanel.vue'
import PreferencesPanel from '@/components/settings/PreferencesPanel.vue'
import AboutPanel from '@/components/settings/AboutPanel.vue'
import StorageInfoDialog from '@/components/settings/StorageInfoDialog.vue'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import {
  clearImageUrlCache,
  listImageIdsStrict,
  pruneUnusedImages,
} from '@/utils/imageStorage'
import {
  buildBackupZip,
  downloadBlob,
  inspectBackupFile,
  restoreBackup,
  type BackupInspection,
} from '@/utils/backup'
import {
  applyUiPreferences,
  clearEmptyDrafts,
  DEFAULT_UI_PREFERENCES,
  loadPreferences,
  readDrafts,
  savePreferences,
  type Preferences,
  type UiPreferences,
} from '@/utils/preferences'
import {
  repairSafeIssues,
  runIntegrityCheck,
  type IntegrityReport,
} from '@/utils/integrity'

const workspace = useWorkspaceStore()
const ui = useUiStore()

const preferences = ref<Preferences>(loadPreferences())
const imageCount = ref(0)
const imageStorageError = ref<string | null>(null)
const IMAGE_STORAGE_WARNING =
  '无法读取本地图片库（IndexedDB）。图片数量与完整性检查暂时不可用，备份导出会被阻止以免生成不完整文件；请检查浏览器存储权限或关闭占用存储的其他标签页。'
const integrityReport = ref<IntegrityReport | null>(null)
const inspection = ref<BackupInspection | null>(null)
const restoreOpen = ref(false)
const storageInfoOpen = ref(false)
const busy = ref(false)
const progress = ref({ stage: '', percent: 0 })
const banner = ref<{ tone: 'success' | 'error'; title: string; detail: string } | null>(null)
type ConfirmAction = 'repair' | 'orphans' | null
const confirmAction = ref<ConfirmAction>(null)

const counts = computed(() => ({
  tasks: workspace.totalTaskCount,
  projects: workspace.totalProjectCount,
  notes: workspace.totalNoteCount,
  ideas: workspace.totalIdeaCount,
  images: imageCount.value,
}))
const orphanCount = computed(() => integrityReport.value?.orphanImageIds.length ?? 0)
const integrityIssues = computed(() => integrityReport.value?.issues.length ?? 0)
const confirmCopy = computed(() => {
  if (confirmAction.value === 'orphans') {
    return {
      title: '清理无引用图片资源？',
      description: `将从 IndexedDB 中删除 ${orphanCount.value} 个没有被任何笔记或草稿引用的图片文件。笔记正文与业务数据不会改变，删除后无法恢复（可提前导出备份）。`,
      confirmLabel: '确认清理图片',
    }
  }
  return {
    title: '修复可安全修复的关联？',
    description: '只会清空指向已删除项目 / 分类 / 任务的失效关联，并重新同步本地存储。不会删除任何任务、项目、笔记、灵感或图片，也不会改动正文内容。',
    confirmLabel: '确认修复',
  }
})

function setProgress(stage: string, percent: number) {
  progress.value = { stage, percent: Math.max(0, Math.min(100, Math.round(percent))) }
}

function showBanner(tone: 'success' | 'error', title: string, detail: string) {
  banner.value = { tone, title, detail }
}

async function refreshImageCount() {
  try {
    imageCount.value = (await listImageIdsStrict()).length
    imageStorageError.value = null
  } catch {
    imageCount.value = 0
    imageStorageError.value = IMAGE_STORAGE_WARNING
  }
}

/** Reads the live store (single source of truth) + IndexedDB + drafts. */
async function computeReport(): Promise<IntegrityReport> {
  const snapshot = workspace.captureWorkspaceSnapshot()
  let storedIds: Set<string>
  try {
    storedIds = new Set(await listImageIdsStrict())
    imageStorageError.value = null
  } catch {
    storedIds = new Set<string>()
    imageStorageError.value = IMAGE_STORAGE_WARNING
  }
  const report = runIntegrityCheck(snapshot, storedIds, readDrafts())
  integrityReport.value = report
  return report
}

onMounted(() => {
  void refreshImageCount()
  void computeReport()
})

/* ---------- export ---------- */

async function handleExport() {
  if (busy.value) return
  busy.value = true
  banner.value = null
  setProgress('准备导出', 4)
  try {
    const report = integrityReport.value ?? (await computeReport())
    const issues = report.issues.map((issue) => `${issue.label} ×${issue.count}`)
    const status = report.errorCount > 0 ? 'error' : report.repairableCount || report.warningCount ? 'warning' : 'ok'
    const built = await buildBackupZip({
      snapshot: workspace.captureWorkspaceSnapshot(),
      preferences: preferences.value,
      drafts: readDrafts(),
      integrityIssues: issues,
      integrityStatus: status,
      kind: 'backup',
      onProgress: setProgress,
    })
    downloadBlob(built.blob, built.filename)
    preferences.value = { ...preferences.value, lastBackupAt: new Date().toISOString() }
    savePreferences(preferences.value)
    await refreshImageCount()
    ui.notify('完整备份已导出')
    showBanner(
      'success',
      `备份已导出：${built.filename}`,
      `包含 ${built.manifest.counts.tasks} 项任务、${built.manifest.counts.projects} 个项目、` +
        `${built.manifest.counts.notes} 篇笔记、${built.manifest.counts.ideas} 条灵感与 ` +
        `${built.manifest.counts.images} 个图片资源。`,
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : '导出过程中发生未知错误。'
    ui.notify('导出失败，请重试', 'error')
    showBanner('error', '导出失败', message)
  } finally {
    busy.value = false
    setProgress('', 0)
  }
}

/* ---------- import / restore ---------- */

async function handleImport(file: File) {
  if (busy.value) return
  busy.value = true
  banner.value = null
  setProgress('读取备份文件', 8)
  try {
    const result = await inspectBackupFile(file)
    inspection.value = result
    restoreOpen.value = true
    if (!result.ok) {
      ui.notify(result.error ?? '备份校验失败，已拒绝导入', 'error')
      showBanner('error', '备份校验未通过', result.error ?? '该文件不是可用的 MINDSPACE 备份。')
    } else {
      setProgress('校验完成', 100)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '读取备份时发生未知错误。'
    ui.notify('读取备份失败', 'error')
    showBanner('error', '读取备份失败', message)
  } finally {
    busy.value = false
  }
}

async function confirmRestore() {
  if (!inspection.value?.ok || busy.value) return
  busy.value = true
  banner.value = null
  setProgress('生成恢复前临时备份', 4)
  try {
    // Safety net: automatically download a full backup of the CURRENT data
    // before anything is overwritten. Never a silent replace.
    try {
      const safety = await buildBackupZip({
        snapshot: workspace.captureWorkspaceSnapshot(),
        preferences: preferences.value,
        drafts: readDrafts(),
        kind: 'pre-restore',
        onProgress: (stage, percent) => setProgress(`生成恢复前备份 · ${stage}`, percent * 0.35),
      })
      downloadBlob(safety.blob, safety.filename)
    } catch {
      throw new Error('恢复前的自动临时备份生成失败，为保护当前数据已取消恢复。')
    }

    const outcome = await restoreBackup({
      inspection: inspection.value,
      captureCurrent: () => workspace.captureWorkspaceSnapshot(),
      applySnapshot: (snapshot, prefs) => {
        workspace.applyWorkspaceSnapshot(snapshot, prefs)
        preferences.value = prefs
      },
      onProgress: (stage, percent) => setProgress(stage, 35 + percent * 0.65),
    })

    if (outcome.ok) {
      preferences.value = loadPreferences()
      applyUiPreferences(preferences.value.ui)
      await refreshImageCount()
      await computeReport()
      restoreOpen.value = false
      ui.notify('数据恢复完成')
      showBanner(
        'success',
        '恢复完成，数据已重新载入',
        '业务数据、界面偏好与图片资源均已按备份完整替换；五个核心模块已同步更新。恢复前的临时备份已自动下载。',
      )
    } else {
      restoreOpen.value = false
      ui.notify('恢复失败', 'error')
      showBanner('error', '恢复未完成', outcome.error ?? '恢复过程中发生错误。')
      await computeReport()
    }
  } catch (error) {
    restoreOpen.value = false
    const message = error instanceof Error ? error.message : '恢复过程中发生未知错误。'
    ui.notify('恢复失败', 'error')
    showBanner('error', '恢复未完成', message)
  } finally {
    busy.value = false
    setProgress('', 0)
  }
}

/* ---------- consistency ---------- */

async function handleCheck() {
  if (busy.value) return
  busy.value = true
  try {
    const report = await computeReport()
    ui.notify(report.ok ? '检查完成，数据一切正常' : `检查完成，发现 ${report.issues.length} 项提示`)
  } finally {
    busy.value = false
  }
}

function requestRepair() {
  confirmAction.value = 'repair'
}
function requestClearOrphans() {
  confirmAction.value = 'orphans'
}

async function performConfirm() {
  const action = confirmAction.value
  confirmAction.value = null
  if (!action || busy.value) return
  busy.value = true
  try {
    if (action === 'repair') {
      const current = workspace.captureWorkspaceSnapshot()
      const { snapshot, fixed } = repairSafeIssues(current)
      workspace.applyWorkspaceSnapshot(snapshot, preferences.value)
      await computeReport()
      ui.notify(`已修复 ${fixed} 处失效关联，未删除任何记录`)
      showBanner('success', '修复完成', `已安全处理 ${fixed} 处失效关联，原有任务、笔记、灵感与正文内容均保留。`)
    } else {
      const keep = integrityReport.value?.referencedImageIds ?? new Set<string>()
      await pruneUnusedImages(keep)
      await refreshImageCount()
      await computeReport()
      ui.notify('无引用图片已清理')
      showBanner('success', '清理完成', '仅删除了没有笔记或草稿引用的图片资源，笔记正文与业务数据未改变。')
    }
  } catch {
    ui.notify('操作失败，请重试', 'error')
  } finally {
    busy.value = false
  }
}

async function handleClearCaches() {
  if (busy.value) return
  busy.value = true
  try {
    const drafts = clearEmptyDrafts()
    const urls = clearImageUrlCache()
    ui.notify('无效缓存已清理，业务数据未改动')
    showBanner(
      'success',
      '缓存清理完成',
      `释放了 ${urls} 个运行时图片 URL、移除了 ${drafts} 个空白编辑器草稿。业务数据均未删除。`,
    )
  } finally {
    busy.value = false
  }
}

/* ---------- preferences ---------- */

function handleToggle(key: keyof UiPreferences, value: boolean) {
  preferences.value = {
    ...preferences.value,
    ui: { ...preferences.value.ui, [key]: value },
  }
  savePreferences(preferences.value)
  applyUiPreferences(preferences.value.ui)
}

function handleResetPrefs() {
  preferences.value = {
    ...preferences.value,
    ui: { ...DEFAULT_UI_PREFERENCES },
  }
  savePreferences(preferences.value)
  applyUiPreferences(preferences.value.ui)
  ui.notify('界面设置已恢复默认，业务数据未改动')
}
</script>

<template>
  <div class="settings-page">
    <SettingsHeader />

    <div v-if="imageStorageError" class="settings-banner settings-banner--error" role="alert">
      <span class="icon-tile icon-tile--coral"><AppIcon name="alert" :size="17" /></span>
      <div class="settings-banner__text">
        <strong>本地图片库读取失败</strong>
        <p>{{ imageStorageError }}</p>
      </div>
    </div>

    <div v-if="banner" class="settings-banner" :class="`settings-banner--${banner.tone}`" role="status">
      <span class="icon-tile" :class="banner.tone === 'success' ? 'icon-tile--mint' : 'icon-tile--coral'">
        <AppIcon :name="banner.tone === 'success' ? 'check' : 'alert'" :size="17" />
      </span>
      <div class="settings-banner__text">
        <strong>{{ banner.title }}</strong>
        <p>{{ banner.detail }}</p>
      </div>
      <button type="button" aria-label="关闭提示" @click="banner = null">
        <AppIcon name="close" :size="16" />
      </button>
    </div>

    <DataOverview
      :tasks="counts.tasks"
      :projects="counts.projects"
      :notes="counts.notes"
      :ideas="counts.ideas"
      :images="counts.images"
      :last-backup-at="preferences.lastBackupAt"
      :last-restore-at="preferences.lastRestoreAt"
      :storage-error="workspace.storageError"
    />

    <div class="settings-grid">
      <div class="settings-col">
        <BackupPanel
          :busy="busy"
          :stage="progress.stage"
          :percent="progress.percent"
          :integrity-issues="integrityIssues"
          @export="handleExport"
          @import="handleImport"
          @show-storage="storageInfoOpen = true"
        />
        <IntegrityPanel
          :report="integrityReport"
          :busy="busy"
          :orphan-count="orphanCount"
          @check="handleCheck"
          @repair="requestRepair"
          @clear-orphans="requestClearOrphans"
          @clear-caches="handleClearCaches"
        />
      </div>
      <div class="settings-col">
        <PreferencesPanel
          :preferences="preferences"
          :busy="busy"
          @toggle="handleToggle"
          @reset="handleResetPrefs"
          @clear-caches="handleClearCaches"
          @show-storage="storageInfoOpen = true"
        />
        <AboutPanel />
      </div>
    </div>

    <footer class="settings-foot">
      <span>所有数据仅保存在当前浏览器</span>
      <span class="settings-foot__sep">·</span>
      <span>迁移到其他域名请使用 ZIP 备份</span>
      <span class="settings-foot__sep">·</span>
      <span>MINDSPACE 不会上传任何内容</span>
    </footer>

    <RestoreDialog
      :open="restoreOpen"
      :inspection="inspection"
      :busy="busy"
      :stage="progress.stage"
      :percent="progress.percent"
      @cancel="restoreOpen = false"
      @confirm="confirmRestore"
    />

    <StorageInfoDialog :open="storageInfoOpen" @close="storageInfoOpen = false" />

    <ConfirmDialog
      :open="confirmAction !== null"
      task-title=""
      :title="confirmCopy.title"
      :description="confirmCopy.description"
      :confirm-label="confirmCopy.confirmLabel"
      @cancel="confirmAction = null"
      @confirm="performConfirm"
    />
  </div>
</template>

<style scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.settings-banner {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 15px 18px;
  border-radius: var(--r-lg);
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-card);
}
.settings-banner--success {
  border-color: #cceede;
  background: #f5fdfa;
}
.settings-banner--error {
  border-color: #f6d9cf;
  background: #fff8f6;
}
.settings-banner__text {
  flex: 1;
  min-width: 0;
}
.settings-banner__text strong {
  font-size: 13px;
  font-weight: 800;
}
.settings-banner__text p {
  margin-top: 4px;
  font-size: 11.5px;
  line-height: 1.75;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.settings-banner > button {
  flex-shrink: 0;
  color: var(--ink-3);
  padding: 3px;
}
.settings-banner > button:hover {
  color: var(--ink);
}
.settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 20px;
  align-items: start;
}
.settings-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}
.settings-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 0 4px 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.settings-foot__sep {
  color: var(--ink-4);
}
@media (max-width: 1100px) {
  .settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .settings-page,
  .settings-col {
    gap: 14px;
  }
  .settings-grid {
    gap: 14px;
  }
}
</style>
