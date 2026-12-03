<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { APP_NAME, APP_TAGLINE, APP_VERSION } from '@/config/settings'
</script>

<template>
  <header class="settings-head card">
    <div class="settings-head__main">
      <div class="eyebrow"><span class="rule-accent"></span> SETTINGS / DATA MANAGEMENT</div>
      <h1 class="settings-head__title">系统设置</h1>
      <p class="settings-head__desc">
        备份、恢复与检查保存在本机的数据。所有操作都在浏览器内完成，不会上传任何内容。
      </p>
    </div>
    <div class="settings-head__meta">
      <span class="icon-tile icon-tile--brand"><AppIcon name="settings" :size="20" /></span>
      <div>
        <div class="eyebrow">{{ APP_NAME }} VERSION</div>
        <strong class="settings-head__version">v{{ APP_VERSION }}</strong>
        <span class="settings-head__tag">{{ APP_TAGLINE }}</span>
      </div>
    </div>
  </header>
</template>

<style scoped>
.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  padding: 26px 30px;
}
.settings-head__main .eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
}
.settings-head__title {
  margin-top: 12px;
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.25;
}
.settings-head__desc {
  margin-top: 9px;
  max-width: 620px;
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--ink-2);
}
.settings-head__meta {
  display: flex;
  align-items: center;
  gap: 13px;
  padding-left: 26px;
  border-left: 1px solid var(--line);
  flex-shrink: 0;
}
.settings-head__meta .icon-tile {
  width: 44px;
  height: 44px;
  border-radius: 14px;
}
.settings-head__version {
  display: block;
  margin-top: 4px;
  font-family: var(--font-latin);
  font-size: 18px;
  font-weight: 800;
  color: var(--ink);
}
.settings-head__tag {
  display: block;
  font-family: var(--font-latin);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--ink-4);
}
@media (max-width: 720px) {
  .settings-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
    padding: 22px 20px;
  }
  .settings-head__title {
    font-size: 25px;
  }
  .settings-head__meta {
    padding-left: 0;
    border-left: 0;
    padding-top: 16px;
    border-top: 1px solid var(--line);
    width: 100%;
  }
}
</style>
