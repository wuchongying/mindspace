<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { APP_NAME, APP_VERSION } from '@/config/settings'
import type { Preferences, UiPreferences } from '@/utils/preferences'

defineProps<{ preferences: Preferences; busy: boolean }>()

const emit = defineEmits<{
  toggle: [key: keyof UiPreferences, value: boolean]
  reset: []
  'clear-caches': []
  'show-storage': []
}>()

const switches: { key: keyof UiPreferences; label: string; detail: string }[] = [
  { key: 'reduceMotion', label: '减弱界面动效', detail: '关闭过渡与动画，适合偏好静态界面的场景。' },
  { key: 'highContrast', label: '高对比文本', detail: '加深次级文字颜色，不改变布局和配色结构。' },
]
</script>

<template>
  <section class="prefs card" aria-label="系统与界面设置">
    <div class="panel-head">
      <div>
        <div class="eyebrow">SYSTEM & INTERFACE</div>
        <h2 class="panel-head__title">系统与界面设置</h2>
      </div>
      <span class="tag tag--neutral">{{ APP_NAME }} v{{ APP_VERSION }}</span>
    </div>

    <div class="prefs__facts">
      <div><span>系统名称</span><strong>{{ APP_NAME }}</strong></div>
      <div><span>当前应用版本</span><strong>v{{ APP_VERSION }}</strong></div>
      <div><span>数据存储方式</span><strong>localStorage + IndexedDB</strong></div>
      <div><span>后端 / 账号</span><strong>不使用 · 纯本地</strong></div>
    </div>

    <div class="eyebrow prefs__label">界面偏好（仅作用于外观，不清空业务数据）</div>
    <div class="prefs__switches">
      <label v-for="item in switches" :key="item.key" class="prefs__row">
        <span class="prefs__row-text">
          <strong>{{ item.label }}</strong>
          <small>{{ item.detail }}</small>
        </span>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="preferences.ui[item.key]"
          :aria-label="item.label"
          :class="{ 'is-on': preferences.ui[item.key] }"
          @click="emit('toggle', item.key, !preferences.ui[item.key])"
        >
          <span class="switch__knob"></span>
        </button>
      </label>
    </div>

    <div class="prefs__actions">
      <button class="btn btn--quiet btn--sm" type="button" :disabled="busy" @click="emit('reset')">
        <AppIcon name="undo" :size="14" />
        恢复默认界面设置
      </button>
      <button class="btn btn--quiet btn--sm" type="button" :disabled="busy" @click="emit('clear-caches')">
        <AppIcon name="spark" :size="14" />
        清理无效缓存
      </button>
      <button class="prefs__link" type="button" @click="emit('show-storage')">
        查看数据存储说明
        <AppIcon name="arrow-up-right" :size="13" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.prefs {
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
.prefs__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 18px;
}
.prefs__facts > div {
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  min-width: 0;
}
.prefs__facts span {
  display: block;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
}
.prefs__facts strong {
  display: block;
  margin-top: 4px;
  font-size: 12.5px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.prefs__label {
  margin: 22px 0 10px;
}
.prefs__switches {
  display: grid;
  gap: 8px;
}
.prefs__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 15px;
  border-radius: var(--r-md);
  border: 1px solid var(--line-soft);
  background: var(--surface);
  cursor: pointer;
}
.prefs__row-text {
  min-width: 0;
}
.prefs__row-text strong {
  display: block;
  font-size: 12.5px;
  font-weight: 700;
}
.prefs__row-text small {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: var(--ink-3);
}
.switch {
  position: relative;
  flex-shrink: 0;
  width: 42px;
  height: 24px;
  border-radius: 999px;
  background: var(--line-strong);
  transition: background 0.2s var(--ease);
}
.switch.is-on {
  background: var(--brand);
}
.switch__knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 4px rgba(20, 38, 78, 0.2);
  transition: transform 0.2s var(--ease-pop);
}
.switch.is-on .switch__knob {
  transform: translateX(18px);
}
.prefs__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 20px;
}
.prefs__link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--brand);
}
.prefs__link:hover {
  text-decoration: underline;
}
@media (max-width: 620px) {
  .prefs {
    padding: 20px 18px 22px;
  }
  .prefs__actions .btn {
    flex: 1 1 100%;
  }
  .prefs__link {
    margin-left: 0;
  }
}
</style>
