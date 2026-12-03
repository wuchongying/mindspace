<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { APP_NAME, APP_TAGLINE, APP_VERSION, ORIGIN_NOTICE } from '@/config/settings'

const currentOrigin = window.location.origin
</script>

<template>
  <section class="about card" aria-label="关于系统">
    <div class="panel-head">
      <div>
        <div class="eyebrow">ABOUT</div>
        <h2 class="panel-head__title">关于系统</h2>
      </div>
      <span class="icon-tile icon-tile--brand"><AppIcon name="spark" :size="18" /></span>
    </div>

    <div class="about__body">
      <div class="about__brand">
        <span class="about__mark">M</span>
        <div>
          <strong>{{ APP_NAME }}</strong>
          <span>{{ APP_TAGLINE }} · v{{ APP_VERSION }}</span>
        </div>
      </div>
      <p>
        一个面向个人使用的轻量数字工作空间：任务、项目、知识笔记与灵感集中管理，
        全部数据保存在当前浏览器本机，不依赖账号、后端或云端同步。
      </p>
      <ul class="about__stack">
        <li><span>前端</span>Vue 3 · Vite · TypeScript · Vue Router · Pinia</li>
        <li><span>业务数据</span>localStorage（版本化 envelope）</li>
        <li><span>图片资源</span>IndexedDB（正文只保存资源 ID）</li>
        <li><span>备份格式</span>ZIP：业务 JSON + 图片二进制 + 清单</li>
        <li><span>部署方式</span>纯静态网页，无服务端接口</li>
      </ul>
      <div class="about__notice">
        <AppIcon name="alert" :size="15" />
        <p>{{ ORIGIN_NOTICE }}</p>
      </div>
      <p class="about__origin">当前站点：{{ currentOrigin }}</p>
    </div>
  </section>
</template>

<style scoped>
.about {
  padding: 24px 28px 26px;
}
.panel-head {
  display: flex;
  align-items: center;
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
.about__body {
  margin-top: 18px;
}
.about__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.about__mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--brand);
  color: #fff;
  font-family: var(--font-latin);
  font-size: 20px;
  font-weight: 800;
}
.about__brand strong {
  display: block;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.02em;
}
.about__brand span {
  display: block;
  margin-top: 2px;
  font-family: var(--font-latin);
  font-size: 10px;
  font-weight: 700;
  color: var(--ink-3);
}
.about__body > p {
  margin-top: 16px;
  font-size: 12.5px;
  line-height: 1.85;
  color: var(--ink-2);
}
.about__stack {
  display: grid;
  gap: 0;
  margin-top: 18px;
  border-top: 1px solid var(--line);
}
.about__stack li {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 2px;
  border-bottom: 1px solid var(--line-soft);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}
.about__stack span {
  width: 88px;
  flex-shrink: 0;
  font-size: 11px;
  color: var(--ink-3);
}
.about__notice {
  display: flex;
  gap: 10px;
  margin-top: 18px;
  padding: 13px 15px;
  border-radius: var(--r-md);
  background: var(--brand-soft);
  color: var(--brand-deep);
}
.about__notice svg {
  flex-shrink: 0;
  margin-top: 2px;
}
.about__notice p {
  font-size: 11.5px;
  line-height: 1.8;
  font-weight: 600;
}
.about__origin {
  margin-top: 12px !important;
  font-size: 11px !important;
  color: var(--ink-4) !important;
  overflow-wrap: anywhere;
}
@media (max-width: 620px) {
  .about {
    padding: 20px 18px 22px;
  }
  .about__stack li {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .about__stack span {
    width: auto;
  }
}
</style>
