<div align="center">

# MINDSPACE

**个人工作中枢 · Personal Workspace**

一个纯前端、离线优先的个人工作台：任务、项目、笔记、灵感四大模块统一在一个明亮轻快的 B 端界面里，数据完全存在你自己的浏览器中。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)
[![Vite 7](https://img.shields.io/badge/Vite-7.3-646cff.svg)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6.svg)](https://www.typescriptlang.org/)
[![Pinia](https://img.shields.io/badge/Pinia-3-yellow.svg)](https://pinia.vuejs.org/)

</div>

---

## 这是什么

MINDSPACE 是一个**个人专用的工作台**，用来把每天真正会用到的东西收在一处：

- **Dashboard** —— 今日概览：统计卡片、最近内容、待办速览，统计卡可直接深链跳转到对应模块。
- **Tasks** —— 任务清单：状态（待办 / 进行中 / 已完成）、优先级、截止日期、搜索、多维筛选与排序。
- **Projects** —— 项目管理：项目 CRUD、实时进度重算（按关联任务完成率）、关联任务与笔记一览。
- **Notes** —— 富文本笔记：Tiptap / ProseMirror 编辑器，标题、列表、引用、代码块，**图片存 IndexedDB 而非 Base64**，支持图片预览与缩放。
- **Ideas** —— 灵感收集：分类、标签、收藏，一键**转化为任务**且原灵感保留、关联状态可追溯。
- **Settings** —— 数据管理：数据概况、一致性检查、**ZIP 全量备份与恢复**（含图片二进制与校验和）。

### 设计取向

- 明亮蓝色、鲜活明快、轻松简洁的 B 端风格。
- 桌面 / 平板 / 手机自适应，移动端提供抽屉式导航。
- **无账号、无后端、无云同步**：所有数据保存在浏览器 localStorage + IndexedDB。

---

## 特性

### 离线优先，零配置

没有服务器、没有数据库、没有登录流程。打开即用，关掉浏览器数据仍在。图片以 Blob 形式存在 IndexedDB，笔记 HTML 里只留一个稳定的资源 id（`mindspace:image/<id>`），避免 Base64 撑爆 localStorage。

### 单一数据源

所有业务状态收在 `useWorkspaceStore`（Pinia）里，六个业务集合通过版本化的 localStorage 信封持久化：

| 存储键 | 内容 |
| --- | --- |
| `mindspace.tasks.v1` | 任务 |
| `mindspace.projects.v1` | 项目 |
| `mindspace.notes.v1` | 笔记 |
| `mindspace.noteCategories.v1` | 笔记分类 |
| `mindspace.ideas.v1` | 灵感 |
| `mindspace.ideaCategories.v1` | 灵感分类 |
| `mindspace.preferences.v1` | 界面偏好 |

### 模块之间真正联动

不是六个孤岛，而是一张网：

- 创建任务 → Dashboard 统计实时更新。
- 创建项目 → 新任务的「关联项目」立刻可选。
- 删除项目 → 关联的任务 / 笔记 / 灵感**保留**，只是解除关联。
- 灵感转化任务 → Tasks 里出现真实任务，灵感标记为已转化并回填任务 id。
- 灵感转化的任务被删除 → 灵感显示「转化任务已被删除」，不留下悬空引用。
- 刷新页面 → 所有联动关系保持一致。

### 数据安全是硬要求

- 损坏的 localStorage 会**自愈**并给出中文提示，而不是白屏。
- IndexedDB 读取失败时**明确报错**，并且**阻止导出**——绝不生成「看起来成功但缺图片」的备份。
- 恢复前自动下载一份临时备份；恢复中途失败会**逐层回滚**业务数据与界面状态。
- 错误 ZIP 会被拦截，原数据不受影响。
- 保存按钮有**同步防重入守卫**，连点不会产生重复任务或重复笔记。

### 富文本笔记

- Tiptap 3 / ProseMirror，标题、列表、引用、代码块、行内链接。
- 支持拖拽 / 粘贴插入图片、删除图片。
- 正文图片支持**单击预览、双击放大、滚轮缩放、拖拽平移、适应屏幕**，编辑态与只读态共用同一套预览组件。
- 编辑器首次聚焦时 Tiptap 的 `TrailingNode` 会自动追加空段落，代码里用内容签名比对过滤掉了这种结构性变更，**点击图片不会再把笔记误标成「未保存」**。

---

## 技术栈

| 领域 | 选型 |
| --- | --- |
| 框架 | Vue 3.5（`<script setup>` + Composition API） |
| 构建 | Vite 7 |
| 语言 | TypeScript 5.9 |
| 状态 | Pinia 3 |
| 路由 | Vue Router 4（历史模式，路由级懒加载） |
| 富文本 | Tiptap 3 / ProseMirror |
| 压缩 | fflate（ZIP 备份） |
| 样式 | 原生 CSS + 设计令牌（`src/styles/tokens.css`），无 UI 框架 |

**没有 UI 组件库，没有状态持久化插件，没有 HTTP 客户端** —— 依赖表保持得尽可能短。

---

## 快速开始

```bash
# 克隆
git clone https://github.com/<your-username>/mindspace.git
cd mindspace

# 安装依赖（Node.js >= 20）
npm install

# 本地开发（默认 http://localhost:5173）
npm run dev

# 类型检查 + 生产构建
npm run build

# 预览生产产物
npm run preview
```

### 环境要求

- Node.js >= 20
- 现代浏览器（Chrome / Edge / Firefox / Safari 最近两个大版本）

### 数据存在哪

数据保存在**当前浏览器**的 localStorage 与 IndexedDB 中，因此：

- 换浏览器、换设备、清理浏览器数据 → 数据不会自动同步。
- 想迁移或备份：Settings → 导出 ZIP，保存文件后在另一台设备导入即可（含图片二进制）。

---

## 项目结构

```
src/
├── components/          # 按模块分组的 UI 组件
│   ├── dashboard/       # 统计概览
│   ├── tasks/           # 任务表单、确认弹窗
│   ├── projects/        # 项目表单、详情部件
│   ├── notes/           # 笔记列表、编辑器、图片预览层
│   │   └── editor/      # Tiptap 扩展与节点视图
│   ├── ideas/           # 灵感表单、转化弹窗
│   └── settings/        # 数据管理部件
├── composables/         # 可复用组合式函数（提交守卫、图片预览单例）
├── config/              # 常量与导航配置
├── layouts/             # 主布局（侧边栏 + 移动抽屉）
├── router/              # 路由定义与懒加载
├── stores/              # Pinia：workspace（唯一数据源）、ui
├── styles/              # 设计令牌、排版、组件样式
├── types/               # 全局类型定义
├── utils/               # 存储、备份、图片处理、完整性检查
└── views/               # 路由级页面组件
```

---

## 质量保障

项目自带一套基于 `puppeteer-core` 驱动本机 Edge 的**自动化验收脚本**，位于 `.qa/`：

| 脚本 | 覆盖内容 |
| --- | --- |
| `qa-core.mjs` | 六模块功能与跨模块联动 |
| `qa-visual.mjs` | 四种视口下的视觉、溢出与响应式 |
| `qa-safety.mjs` | 数据安全、备份恢复、异常与稳定性 |
| `qa-prod.mjs` | 生产构建产物的路由、懒加载与资源 |
| `qa-image-preview.mjs` | 图片预览与缩放交互 |
| `qa-static.mjs` | 静态代码与依赖扫描 |

运行方式（需本地有 Edge 与 Chrome DevTools 协议）：

```bash
npm install --no-save puppeteer-core
node .qa/qa-core.mjs
```

脚本全部使用**独立的浏览器 profile 目录**并注入带 `QA-` 前缀的测试数据，绝不读取或覆盖你的真实数据。

---

## 贡献

欢迎提交 Issue 和 Pull Request。开始之前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 许可

[MIT](LICENSE) © MINDSPACE contributors
