/** Phase 6 settings / backup constants.
 *
 *  All values here are display + format metadata ONLY. Business data always
 *  lives in the six existing localStorage keys and the IndexedDB image store;
 *  this module never reads or writes user records. */

export const APP_NAME = 'MINDSPACE'
/** Product version shown in Settings / About and stamped into every backup. */
export const APP_VERSION = '0.6.0'
export const APP_TAGLINE = 'PERSONAL WORKSPACE'

/** Bumped when the ZIP layout changes. `inspectBackupFile` refuses a newer
 *  backup version rather than guessing at an unknown structure. */
export const BACKUP_VERSION = 1
/** Bumped when the shape of an individual business record changes. */
export const DATA_FORMAT_VERSION = 1
/** Guards against importing a ZIP produced by a different application. */
export const BACKUP_APP_ID = 'MINDSPACE'

/** Hard ceiling for an uploaded ZIP. A corrupted / hostile file must not be
 *  allowed to balloon memory while inflating. */
export const MAX_BACKUP_FILE_SIZE = 200 * 1024 * 1024

export const DRAFT_PREFIX = 'mindspace.noteDraft.'

/** Human-readable storage map used by the "查看数据存储说明" dialog. */
export const STORAGE_ENTRIES: { key: string; label: string; detail: string; kind: string }[] = [
  {
    key: 'mindspace.tasks.v1',
    label: '任务',
    detail: '任务标题、描述、优先级、状态、截止日期、关联项目与时间戳。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.projects.v1',
    label: '项目',
    detail: '项目信息、状态、手动进度与起止日期。项目进度由关联任务实时计算。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.notes.v1',
    label: '知识笔记',
    detail: '笔记正文（纯文本或富文本 HTML）、分类、标签、收藏、置顶与关联项目。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.noteCategories.v1',
    label: '笔记分类',
    detail: '五个内置分类与自建分类；内置分类不可删除。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.ideas.v1',
    label: '灵感',
    detail: '灵感正文、分类、标签、收藏、转化状态与关联任务 ID。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.ideaCategories.v1',
    label: '灵感分类',
    detail: '六个预设分类与自建分类。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.preferences.v1',
    label: '界面偏好',
    detail: '界面显示偏好、最近一次备份时间与恢复时间。不包含任何业务数据。',
    kind: 'localStorage',
  },
  {
    key: 'mindspace.images / images',
    label: '笔记图片',
    detail: '富文本笔记中的图片 Blob 与尺寸信息。正文只保存资源 ID，不含 Base64。',
    kind: 'IndexedDB',
  },
  {
    key: 'mindspace.noteDraft.*',
    label: '编辑器草稿',
    detail: '未保存的笔记编辑内容（会话级）。属于临时状态，随浏览器会话结束失效。',
    kind: 'sessionStorage',
  },
]

/** Origin isolation is the reason backups exist at all. */
export const ORIGIN_NOTICE =
  '浏览器按「协议 + 域名 + 端口」隔离本地存储，开发环境与线上域名的数据互不相通。请在本页导出 ZIP 备份，再到目标域名导入，即可完成数据迁移。'
