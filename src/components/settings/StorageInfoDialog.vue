<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { ORIGIN_NOTICE, STORAGE_ENTRIES } from '@/config/settings'
import { BUSINESS_STORAGE_KEYS } from '@/utils/storageRegistry'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <Transition name="fade">
    <div v-if="open" class="modal-backdrop" @click.self="emit('close')">
      <div class="storage" role="dialog" aria-modal="true" aria-labelledby="storage-title">
        <div class="storage__head">
          <div>
            <div class="eyebrow">LOCAL STORAGE MAP</div>
            <h2 id="storage-title" class="storage__title">数据存储说明</h2>
          </div>
          <button class="storage__close" type="button" aria-label="关闭" @click="emit('close')">
            <AppIcon name="close" :size="18" />
          </button>
        </div>

        <div class="storage__body">
          <p class="storage__intro">
            MINDSPACE 没有后端。所有业务数据都写在当前浏览器的本地存储里，由 Pinia 单一数据源统一管理，
            写入后刷新页面不会丢失。
          </p>

          <table class="storage__table">
            <thead>
              <tr><th>存储位置</th><th>内容</th><th>说明</th></tr>
            </thead>
            <tbody>
              <tr v-for="entry in STORAGE_ENTRIES" :key="entry.key">
                <td>
                  <code>{{ entry.key }}</code>
                  <span class="storage__kind">{{ entry.kind }}</span>
                </td>
                <td><strong>{{ entry.label }}</strong></td>
                <td>{{ entry.detail }}</td>
              </tr>
            </tbody>
          </table>

          <div class="storage__note">
            <AppIcon name="alert" :size="15" />
            <p>{{ ORIGIN_NOTICE }}</p>
          </div>

          <div class="storage__note storage__note--soft">
            <AppIcon name="check" :size="15" />
            <p>
              备份与恢复统一通过数据管理层读写上述 {{ BUSINESS_STORAGE_KEYS.length - 1 }} 个业务 key、
              界面偏好 key 与 IndexedDB 图片库，不会把同一份数据重复保存到多个位置。
              导出的 ZIP 同时包含 localStorage 文本数据和 IndexedDB 图片，可在不同域名间迁移。
            </p>
          </div>
        </div>

        <div class="storage__footer">
          <button class="btn btn--primary" type="button" @click="emit('close')">知道了</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 95;
  display: grid;
  place-items: center;
  padding: 22px;
  background: rgba(20, 38, 78, 0.34);
  overflow-y: auto;
}
.storage {
  width: min(100%, 720px);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-float);
  overflow: hidden;
}
.storage__head,
.storage__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 26px;
}
.storage__head {
  border-bottom: 1px solid var(--line);
}
.storage__footer {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}
.storage__title {
  margin-top: 8px;
  font-size: 19px;
  font-weight: 800;
}
.storage__close {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: var(--ink-3);
}
.storage__close:hover {
  background: var(--paper-deep);
}
.storage__body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 26px 24px;
}
.storage__intro {
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--ink-2);
}
.storage__table {
  width: 100%;
  margin-top: 18px;
  border-collapse: collapse;
  font-size: 11.5px;
}
.storage__table th {
  padding: 9px 10px;
  text-align: left;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--ink-3);
  background: var(--surface-alt);
  border-bottom: 1px solid var(--line);
}
.storage__table td {
  padding: 10px;
  vertical-align: top;
  border-bottom: 1px solid var(--line-soft);
  color: var(--ink-2);
  line-height: 1.65;
}
.storage__table td:first-child {
  width: 34%;
}
.storage__table td strong {
  color: var(--ink);
  font-size: 12px;
}
.storage__table code {
  display: block;
  font-family: var(--font-latin);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--brand-deep);
  overflow-wrap: anywhere;
}
.storage__kind {
  display: inline-block;
  margin-top: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
  font-family: var(--font-latin);
  font-size: 9px;
  font-weight: 700;
}
.storage__note {
  display: flex;
  gap: 10px;
  margin-top: 18px;
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: var(--brand-soft);
  color: var(--brand-deep);
}
.storage__note svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.storage__note p {
  font-size: 11.5px;
  line-height: 1.8;
  font-weight: 600;
}
.storage__note--soft {
  background: var(--surface-alt);
  color: var(--ink-2);
}
@media (max-width: 620px) {
  .modal-backdrop {
    padding: 12px;
  }
  .storage__head,
  .storage__body,
  .storage__footer {
    padding-left: 18px;
    padding-right: 18px;
  }
  .storage__table thead {
    display: none;
  }
  .storage__table tr {
    display: grid;
    gap: 4px;
    padding: 10px 0;
    border-bottom: 1px solid var(--line-soft);
  }
  .storage__table td {
    display: block;
    padding: 0;
    border: 0;
    width: auto !important;
  }
  .storage__table td:first-child {
    order: -1;
  }
}
</style>
