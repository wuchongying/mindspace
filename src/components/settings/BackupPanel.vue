<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  busy: boolean
  stage: string
  percent: number
  integrityIssues: number
}>()

const emit = defineEmits<{
  export: []
  import: [file: File]
  'show-storage': []
}>()

const fileInput = ref<HTMLInputElement | null>(null)

function pickFile() {
  fileInput.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Reset so choosing the SAME file twice still fires a change event.
  input.value = ''
  if (file) emit('import', file)
}
</script>

<template>
  <section class="backup card" aria-label="数据备份与恢复">
    <div class="panel-head">
      <div>
        <div class="eyebrow">BACKUP & RESTORE</div>
        <h2 class="panel-head__title">数据备份与恢复</h2>
      </div>
      <span class="tag tag--neutral">ZIP 完整备份</span>
    </div>

    <p class="backup__intro">
      导出一份包含全部业务数据与笔记图片的 ZIP 文件，可在任意浏览器、任意域名导入，用于备份或迁移。
      数据只保存在本机，备份文件不会上传到任何服务器。
    </p>

    <div class="backup__actions">
      <button class="btn btn--primary" type="button" :disabled="busy" @click="emit('export')">
        <AppIcon name="inbox" :size="15" />
        导出全部数据
      </button>
      <button class="btn btn--quiet" type="button" :disabled="busy" @click="pickFile">
        <AppIcon name="folder" :size="15" />
        导入备份数据
      </button>
      <button class="backup__info-link" type="button" @click="emit('show-storage')">
        查看数据存储说明
        <AppIcon name="arrow-up-right" :size="13" />
      </button>
      <input
        ref="fileInput"
        class="sr-only"
        type="file"
        accept=".zip,application/zip"
        aria-label="选择备份 ZIP 文件"
        @change="onFileChange"
      />
    </div>

    <div v-if="busy" class="backup__progress" role="status" aria-live="polite">
      <div class="backup__progress-top">
        <span>{{ stage || '正在处理…' }}</span>
        <strong>{{ percent }}%</strong>
      </div>
      <div class="backup__track"><div class="backup__fill" :style="{ width: `${percent}%` }"></div></div>
      <p>请保持页面打开，完成后会显示结果提示。</p>
    </div>

    <div class="backup__grid">
      <div class="backup__box">
        <div class="eyebrow">INCLUDED IN THE ZIP</div>
        <ul class="backup__list">
          <li><AppIcon name="check" :size="13" /> 任务、项目、笔记、灵感</li>
          <li><AppIcon name="check" :size="13" /> 笔记分类、灵感分类、标签</li>
          <li><AppIcon name="check" :size="13" /> IndexedDB 中的图片二进制文件</li>
          <li><AppIcon name="check" :size="13" /> 界面偏好与编辑器草稿</li>
          <li><AppIcon name="check" :size="13" /> ID、时间戳与关联关系原样保留</li>
        </ul>
      </div>
      <div class="backup__box backup__box--notice">
        <div class="eyebrow">RESTORE POLICY</div>
        <h3>当前仅支持「完整替换」</h3>
        <p>
          恢复会用备份内容覆盖当前的全部业务数据和图片，并在恢复前自动下载一份当前数据的临时备份。
          不提供按 ID 合并导入：跨实体关联与重复 ID 无法可靠自动解决，一个看似可用却不安全的合并功能不如不做。
        </p>
        <p v-if="integrityIssues" class="backup__hint">
          当前数据有 {{ integrityIssues }} 项一致性提示，导出时会一并记录到备份清单中。
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.backup {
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
.backup__intro {
  margin-top: 16px;
  max-width: 800px;
  font-size: 12.5px;
  line-height: 1.85;
  color: var(--ink-2);
}
.backup__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
.backup__info-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--brand);
}
.backup__info-link:hover {
  text-decoration: underline;
}
.backup__progress {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: var(--r-md);
  background: var(--brand-soft);
}
.backup__progress-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  font-weight: 700;
  color: var(--brand-deep);
}
.backup__track {
  height: 7px;
  margin-top: 10px;
  border-radius: 999px;
  background: var(--brand-tint);
  overflow: hidden;
}
.backup__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--brand);
  transition: width 0.24s var(--ease);
}
.backup__progress p {
  margin-top: 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-2);
}
.backup__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-top: 22px;
}
.backup__box {
  padding: 16px 18px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
}
.backup__box--notice {
  background: var(--amber-soft);
  border-color: #f6e2be;
}
.backup__list {
  margin-top: 12px;
  display: grid;
  gap: 8px;
}
.backup__list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}
.backup__list svg {
  color: var(--mint-deep);
  flex-shrink: 0;
}
.backup__box h3 {
  margin-top: 10px;
  font-size: 14px;
  font-weight: 800;
  color: var(--amber-deep);
}
.backup__box p {
  margin-top: 8px;
  font-size: 11.5px;
  line-height: 1.8;
  color: var(--ink-2);
}
.backup__hint {
  color: var(--amber-deep) !important;
  font-weight: 700;
}
@media (max-width: 900px) {
  .backup__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 620px) {
  .backup {
    padding: 20px 18px 22px;
  }
  .backup__actions .btn {
    flex: 1 1 100%;
  }
  .backup__info-link {
    margin-left: 0;
  }
}
</style>
