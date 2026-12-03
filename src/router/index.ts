import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
import DashboardView from '@/views/DashboardView.vue'
import TasksView from '@/views/TasksView.vue'
import ProjectsView from '@/views/ProjectsView.vue'
import ProjectDetailView from '@/views/ProjectDetailView.vue'
import NotesView from '@/views/NotesView.vue'
import NoteDetailView from '@/views/NoteDetailView.vue'
import IdeasView from '@/views/IdeasView.vue'
import IdeaDetailView from '@/views/IdeaDetailView.vue'

/** Settings pulls in the ZIP codec (fflate). Loading it only when /settings
 *  is visited keeps the five core modules' first paint unchanged. */
const loadSettingsView = () => import('@/views/SettingsView.vue')

/** The rich editor pulls in Tiptap / ProseMirror (~430 KB). Loading it only
 *  when an editor route is visited keeps every other module's first paint
 *  exactly as light as it was before this upgrade. */
const loadNoteEditor = () => import('@/views/NoteEditorView.vue')
import PlaceholderView from '@/views/PlaceholderView.vue'
import { settingsNav, workspaceNav, type NavItem } from '@/config/navigation'
import type { IconName } from '@/types'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    eyebrow?: string
    description?: string
    icon?: IconName
    highlights?: string[]
  }
}

function metaFrom(item: NavItem) {
  return {
    title: item.label,
    eyebrow: item.eyebrow,
    description: item.description,
    icon: item.icon,
    highlights: item.highlights,
  }
}

const placeholderRoutes: RouteRecordRaw[] = [...workspaceNav, settingsNav]
  .filter((item) => !item.ready)
  .map((item) => ({
    path: item.path,
    name: item.name,
    component: PlaceholderView,
    meta: metaFrom(item),
  }))

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: MainLayout,
    children: [
      {
        path: '',
        name: 'overview',
        component: DashboardView,
        meta: metaFrom(workspaceNav[0]),
      },
      {
        path: '/tasks',
        name: 'tasks',
        component: TasksView,
        meta: metaFrom(workspaceNav[1]),
      },
      {
        path: '/projects',
        name: 'projects',
        component: ProjectsView,
        meta: metaFrom(workspaceNav[2]),
      },
      {
        path: '/projects/:id',
        name: 'project-detail',
        component: ProjectDetailView,
        meta: {
          title: '项目详情',
          eyebrow: 'PROJECTS',
          description: '项目信息、关联任务与实时进度。',
          icon: 'projects' as IconName,
          highlights: [],
        },
      },
      {
        path: '/notes',
        name: 'notes',
        component: NotesView,
        meta: metaFrom(workspaceNav[3]),
      },
      /* Static / multi-segment note routes are declared before `/notes/:id`
         so "new" can never be mistaken for a note id. */
      {
        path: '/notes/new',
        name: 'note-create',
        component: loadNoteEditor,
        meta: {
          title: '新建笔记',
          eyebrow: 'NOTES',
          description: '富文本编辑、图片插入与笔记属性。',
          icon: 'notes' as IconName,
          highlights: [],
        },
      },
      {
        path: '/notes/:id/edit',
        name: 'note-edit',
        component: loadNoteEditor,
        meta: {
          title: '编辑笔记',
          eyebrow: 'NOTES',
          description: '修改正文、格式、图片与笔记属性。',
          icon: 'notes' as IconName,
          highlights: [],
        },
      },
      {
        path: '/notes/:id',
        name: 'note-detail',
        component: NoteDetailView,
        meta: {
          title: '笔记详情',
          eyebrow: 'NOTES',
          description: '完整正文、分类标签与关联项目。',
          icon: 'notes' as IconName,
          highlights: [],
        },
      },
      {
        path: '/ideas',
        name: 'ideas',
        component: IdeasView,
        meta: metaFrom(workspaceNav[4]),
      },
      {
        path: '/ideas/:id',
        name: 'idea-detail',
        component: IdeaDetailView,
        meta: {
          title: '灵感详情',
          eyebrow: 'IDEAS',
          description: '完整灵感内容、分类标签、关联项目与转化状态。',
          icon: 'ideas' as IconName,
          highlights: [],
        },
      },
      {
        path: '/settings',
        name: 'settings',
        component: loadSettingsView,
        meta: metaFrom(settingsNav),
      },
      ...placeholderRoutes,
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (to.hash) {
      // The page transition mounts the new view slightly after navigation,
      // so resolve the scroll target once it is in the DOM.
      return new Promise((resolve) => {
        window.setTimeout(
          () => resolve({ el: to.hash, top: 92, behavior: 'smooth' as const }),
          280,
        )
      })
    }
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

export default router
