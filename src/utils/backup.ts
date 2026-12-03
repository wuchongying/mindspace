/** Phase 6: complete ZIP backup / restore pipeline.
 *
 *  A backup is a self-contained ZIP: business JSON (all six localStorage
 *  envelopes + preferences + drafts), every IndexedDB image as a real binary
 *  file, an image index and a manifest with version/checksum metadata.
 *
 *  Restore is FULL REPLACE ONLY. Merge import is intentionally NOT offered:
 *  merging records with colliding ids, colliding image ids and cross-entity
 *  references cannot be made safe without a conflict-resolution model, and a
 *  "looks like it works" merge is worse than no merge at all.
 *
 *  Every restore captures the complete current environment first and rolls it
 *  back on ANY failure, so a half-written state can never be left behind. */

import { strFromU8, strToU8, unzip, zip, type Unzipped, type AsyncZippable } from 'fflate'
import {
  APP_NAME,
  APP_VERSION,
  BACKUP_APP_ID,
  BACKUP_VERSION,
  DATA_FORMAT_VERSION,
  MAX_BACKUP_FILE_SIZE,
} from '@/config/settings'
import {
  listStoredImages,
  listStoredImagesStrict,
  replaceAllImages,
  clearImageUrlCache,
  type StoredImage,
} from './imageStorage'
import {
  captureRawStorage,
  countSnapshot,
  envelopeFor,
  restoreRawStorage,
  validateCollections,
  writeSnapshot,
  COLLECTION_SPECS,
  type WorkspaceSnapshot,
} from './storageRegistry'
import {
  applyUiPreferences,
  defaultPreferences,
  loadPreferences,
  readDrafts,
  savePreferences,
  writeDrafts,
  type Preferences,
} from './preferences'
import { collectReferencedImageIds } from './integrity'

export const MANIFEST_PATH = 'manifest.json'
export const DATA_PATH = 'data.json'
export const IMAGE_INDEX_PATH = 'resources/index.json'
export const README_PATH = 'README.txt'

const IMAGE_ID_PATTERN = /^[A-Za-z0-9_-]+$/

/** The unzipped byte arrays are kept OUT of the inspection object so a Vue ref
 *  never deep-proxies megabytes of binary data. The holder is keyed by a plain
 *  STRING id (not object identity): a `ref()` proxies the inspection object,
 *  which would make a WeakMap lookup miss and break the restore. */
const payloadHolder = new Map<string, Unzipped>()
let payloadSequence = 0
function attachPayload(inspection: BackupInspection, files: Unzipped): BackupInspection {
  payloadSequence += 1
  const id = `payload-${Date.now().toString(36)}-${payloadSequence}`
  inspection.payloadId = id
  payloadHolder.set(id, files)
  // Keep at most 4 inspected archives in memory (cancel / retry can pile up).
  if (payloadHolder.size > 4) {
    const oldest = payloadHolder.keys().next().value
    if (oldest) payloadHolder.delete(oldest)
  }
  return inspection
}
function filesBytes(inspection: BackupInspection, path: string): Uint8Array {
  const id = inspection.payloadId
  return (id ? payloadHolder.get(id) : undefined)?.[path] ?? new Uint8Array(0)
}

export interface BackupCounts {
  tasks: number
  projects: number
  notes: number
  noteCategories: number
  ideas: number
  ideaCategories: number
  tags: number
  images: number
}

export interface BackupManifest {
  appId: string
  backupVersion: number
  dataFormatVersion: number
  appVersion: string
  exportedAt: string
  origin: string
  dataFormat: string
  dataChecksum: string
  counts: BackupCounts
  integrity: { status: 'ok' | 'warning' | 'error'; issues: string[] }
  fileList: string[]
}

export interface BackupDataFile {
  formatVersion: number
  collections: Record<string, unknown>
  preferences: Preferences
  drafts: Record<string, string>
}

export interface ImageIndexEntry {
  id: string
  file: string
  mime: string
  width: number
  height: number
  size: number
  createdAt: string
  checksum: string
}

export type ProgressFn = (stage: string, percent: number) => void

/* ---------- low-level helpers ---------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** FNV-1a — a fast, dependency-free integrity checksum (not a security hash). */
export function checksum(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let hash = 0x811c9dc5
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i]
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function toBlob(bytes: Uint8Array, type: string): Blob {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return new Blob([buffer], { type })
}

function zipAsync(files: AsyncZippable): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    zip(files, { level: 6 }, (error, data) => (error ? reject(error) : resolve(data)))
  })
}

function unzipAsync(bytes: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => {
    unzip(bytes, (error, files) => (error ? reject(error) : resolve(files)))
  })
}

function extensionFor(mime: string): string {
  if (/png/i.test(mime)) return 'png'
  if (/jpe?g/i.test(mime)) return 'jpg'
  if (/webp/i.test(mime)) return 'webp'
  if (/gif/i.test(mime)) return 'gif'
  return 'bin'
}

function stamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

export function backupFilename(kind: 'backup' | 'pre-restore' = 'backup', date = new Date()): string {
  const label = kind === 'backup' ? 'Backup' : 'BeforeRestore'
  return `${APP_NAME}_${label}_${stamp(date)}.zip`
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

async function tick(onProgress: ProgressFn | undefined, stage: string, percent: number) {
  onProgress?.(stage, percent)
  // Yield to the browser so the progress text actually paints.
  await new Promise<void>((resolve) => window.setTimeout(resolve, 24))
}

/* ---------- export ---------- */

export interface BuildBackupOptions {
  snapshot: WorkspaceSnapshot
  preferences: Preferences
  drafts: Record<string, string>
  integrityIssues?: string[]
  integrityStatus?: 'ok' | 'warning' | 'error'
  kind?: 'backup' | 'pre-restore'
  onProgress?: ProgressFn
}

export interface BuiltBackup {
  blob: Blob
  bytes: Uint8Array
  filename: string
  manifest: BackupManifest
}

export async function buildBackupZip(options: BuildBackupOptions): Promise<BuiltBackup> {
  const {
    snapshot, preferences, drafts,
    integrityIssues = [], integrityStatus = 'ok',
    kind = 'backup', onProgress,
  } = options

  await tick(onProgress, '整理业务数据', 8)
  // Fail fast on an unreadable image store: a backup that silently omits every
  // picture is worse than no backup, because the user would trust it.
  let images: StoredImage[]
  try {
    images = await listStoredImagesStrict()
  } catch {
    throw new Error(
      '无法读取本地图片库（IndexedDB）。为避免导出缺少图片的备份，本次导出已取消；请检查浏览器存储权限或关闭占用存储的其他标签页。',
    )
  }
  await tick(onProgress, `读取 ${images.length} 个图片资源`, 26)

  const collections: Record<string, unknown> = {}
  for (const spec of COLLECTION_SPECS) {
    collections[spec.key] = envelopeFor(spec, snapshot[spec.key] as unknown[])
  }

  const dataFile: BackupDataFile = {
    formatVersion: DATA_FORMAT_VERSION,
    collections,
    preferences: { ...preferences, ui: { ...preferences.ui } },
    drafts: { ...drafts },
  }
  const dataText = JSON.stringify(dataFile, null, 2)

  const tags = new Set<string>()
  for (const note of snapshot.notes) for (const tag of note.tags) tags.add(tag)
  for (const idea of snapshot.ideas) for (const tag of idea.tags) tags.add(tag)

  const imageEntries: ImageIndexEntry[] = []
  const files: AsyncZippable = {
    [DATA_PATH]: strToU8(dataText),
  }
  for (const image of images) {
    if (!IMAGE_ID_PATTERN.test(image.id)) continue
    const bytes = new Uint8Array(await image.blob.arrayBuffer())
    const file = `resources/${image.id}.${extensionFor(image.mime)}`
    files[file] = bytes
    imageEntries.push({
      id: image.id,
      file,
      mime: image.mime,
      width: image.width,
      height: image.height,
      size: bytes.byteLength,
      createdAt: image.createdAt,
      checksum: checksum(bytes),
    })
  }
  await tick(onProgress, '生成资源索引', 48)

  files[IMAGE_INDEX_PATH] = strToU8(JSON.stringify(imageEntries, null, 2))
  const counts: BackupCounts = {
    ...countSnapshot(snapshot),
    tags: tags.size,
    images: imageEntries.length,
  }
  const manifest: BackupManifest = {
    appId: BACKUP_APP_ID,
    backupVersion: BACKUP_VERSION,
    dataFormatVersion: DATA_FORMAT_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    origin: window.location.origin,
    dataFormat: 'mindspace.local.v1',
    dataChecksum: checksum(dataText),
    counts,
    integrity: { status: integrityStatus, issues: integrityIssues.slice(0, 20) },
    fileList: Object.keys(files).concat([MANIFEST_PATH, README_PATH]).sort(),
  }
  files[MANIFEST_PATH] = strToU8(JSON.stringify(manifest, null, 2))
  files[README_PATH] = strToU8(
    [
      `${APP_NAME} 完整数据备份`,
      '================================',
      `导出时间：${manifest.exportedAt}`,
      `导出来源：${manifest.origin}（仅供参考，恢复时不校验域名）`,
      `应用版本：${APP_VERSION} / 备份版本：${BACKUP_VERSION} / 数据格式版本：${DATA_FORMAT_VERSION}`,
      '',
      '文件说明',
      '  manifest.json          备份元信息、数量统计、校验值',
      '  data.json              六个业务集合 + 界面偏好 + 编辑器草稿',
      '  resources/index.json   图片资源索引（ID、格式、尺寸、校验值）',
      '  resources/*            图片二进制文件（PNG / JPG / WebP / GIF）',
      '',
      '恢复方式',
      '  打开 MINDSPACE → 设置 → 数据恢复 → 选择本 ZIP 文件 → 确认完整替换。',
      '  浏览器按 Origin 隔离本地存储，可用本文件把开发环境数据迁移到线上域名。',
      '',
      '注意：恢复为「完整替换」，会用本备份覆盖目标环境的全部业务数据与图片。',
      '      恢复前系统会自动下载一份当前数据的临时备份。',
    ].join('\n'),
  )

  await tick(onProgress, '打包 ZIP 文件', 70)
  const bytes = await zipAsync(files)
  await tick(onProgress, '备份文件已生成', 100)
  return {
    blob: toBlob(bytes, 'application/zip'),
    bytes,
    filename: backupFilename(kind),
    manifest,
  }
}

/* ---------- inspection ---------- */

export interface BackupInspection {
  ok: boolean
  /** Fatal reason. When set, the file must be rejected. */
  error: string | null
  /** Non-fatal problems the user must acknowledge before restoring. */
  warnings: string[]
  /** Stable key into the non-reactive ZIP payload holder (survives Vue proxies). */
  payloadId?: string
  filename: string
  fileSize: number
  manifest: BackupManifest | null
  counts: BackupCounts | null
  snapshot: WorkspaceSnapshot | null
  preferences: Preferences | null
  drafts: Record<string, string>
  imageEntries: ImageIndexEntry[]
  missingImageIds: string[]
  errors: string[]
}

function failed(file: File, error: string): BackupInspection {
  return {
    ok: false, error, warnings: [], filename: file.name, fileSize: file.size,
    manifest: null, counts: null, snapshot: null, preferences: null,
    drafts: {}, imageEntries: [], missingImageIds: [], errors: [error],
  }
}

function readJson<T>(files: Unzipped, path: string): T | null {
  const bytes = files[path]
  if (!bytes) return null
  try {
    return JSON.parse(strFromU8(bytes)) as T
  } catch {
    return null
  }
}

function parsePreferences(raw: unknown): Preferences {
  const base = defaultPreferences()
  if (!isRecord(raw)) return base
  const ui = isRecord(raw.ui) ? raw.ui : {}
  return {
    version: 1,
    appName: APP_NAME,
    lastBackupAt: typeof raw.lastBackupAt === 'string' ? raw.lastBackupAt : null,
    lastRestoreAt: typeof raw.lastRestoreAt === 'string' ? raw.lastRestoreAt : null,
    ui: { reduceMotion: ui.reduceMotion === true, highContrast: ui.highContrast === true },
  }
}

/** Reads + fully validates a backup WITHOUT touching any live data. */
export async function inspectBackupFile(file: File): Promise<BackupInspection> {
  if (file.size > MAX_BACKUP_FILE_SIZE) {
    return failed(file, `文件超过 ${Math.round(MAX_BACKUP_FILE_SIZE / 1024 / 1024)} MB 上限，已拒绝导入。`)
  }
  if (!/\.zip$/i.test(file.name)) {
    return failed(file, '文件格式错误：请选择以 .zip 结尾的 MINDSPACE 备份文件。')
  }
  if (file.size < 22) return failed(file, '文件过小，不是有效的 ZIP 备份。')

  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return failed(file, '无法读取该文件，请重新选择。')
  }
  // PK\x03\x04 (normal) or PK\x05\x06 (empty archive)
  const isZip = (bytes[0] === 0x50 && bytes[1] === 0x4b &&
    ((bytes[2] === 3 && bytes[3] === 4) || (bytes[2] === 5 && bytes[3] === 6)))
  if (!isZip) return failed(file, '文件格式错误：该文件不是有效的 ZIP 压缩包。')

  let files: Unzipped
  try {
    files = await unzipAsync(bytes)
  } catch {
    return failed(file, 'ZIP 文件损坏或无法解压，已拒绝导入。')
  }

  const manifest = readJson<BackupManifest>(files, MANIFEST_PATH)
  if (!manifest) return failed(file, '备份缺少 manifest.json，无法确认格式，已拒绝导入。')
  if (manifest.appId !== BACKUP_APP_ID) {
    return failed(file, '这不是 MINDSPACE 备份文件（appId 不匹配），已拒绝导入。')
  }
  if (typeof manifest.backupVersion !== 'number' || manifest.backupVersion > BACKUP_VERSION) {
    return failed(file, `备份版本 ${String(manifest.backupVersion)} 高于当前应用支持的版本 ${BACKUP_VERSION}，请升级应用后再导入。`)
  }
  if (manifest.dataFormatVersion !== DATA_FORMAT_VERSION) {
    return failed(file, `数据格式版本不兼容（备份 ${String(manifest.dataFormatVersion)} / 当前 ${DATA_FORMAT_VERSION}），已拒绝导入。`)
  }
  const dataBytes = files[DATA_PATH]
  if (!dataBytes) return failed(file, '备份缺少 data.json，业务数据不完整，已拒绝导入。')
  const dataText = strFromU8(dataBytes)
  if (manifest.dataChecksum && checksum(dataText) !== manifest.dataChecksum) {
    return failed(file, 'data.json 校验值不匹配，备份可能已损坏或被修改，已拒绝导入。')
  }
  const data = readJson<BackupDataFile>(files, DATA_PATH)
  if (!data) return failed(file, 'data.json 无法解析，已拒绝导入。')
  if (data.formatVersion !== DATA_FORMAT_VERSION) {
    return failed(file, 'data.json 的数据格式版本不兼容，已拒绝导入。')
  }

  const validation = validateCollections(data.collections)
  const errors = [...validation.errors]
  const warnings = [...validation.warnings]

  const actualCounts = countSnapshot(validation.snapshot)
  if (isRecord(manifest.counts)) {
    for (const key of Object.keys(actualCounts) as (keyof typeof actualCounts)[]) {
      if (typeof manifest.counts[key] === 'number' && manifest.counts[key] !== actualCounts[key]) {
        errors.push(`清单中的「${key}」数量与实际数据不一致，备份可能不完整。`)
      }
    }
  }

  // Resource index is mandatory (written even when there are zero images).
  const indexBytes = files[IMAGE_INDEX_PATH]
  if (!indexBytes) {
    errors.push('备份缺少 resources/index.json，无法确认图片资源完整性。')
  }
  let imageEntries: ImageIndexEntry[] = []
  if (indexBytes) {
    try {
      const parsed: unknown = JSON.parse(strFromU8(indexBytes))
      if (!Array.isArray(parsed)) throw new Error('index')
      imageEntries = parsed as ImageIndexEntry[]
    } catch {
      errors.push('resources/index.json 格式不正确，已拒绝导入。')
    }
  }
  for (const entry of imageEntries) {
    if (!entry || typeof entry.id !== 'string' || !IMAGE_ID_PATTERN.test(entry.id)) {
      errors.push('图片索引中存在非法资源 ID，已拒绝导入。')
      continue
    }
    if (typeof entry.file !== 'string' || !entry.file.startsWith('resources/') || entry.file.includes('..')) {
      errors.push(`图片 ${entry.id} 的文件路径不合法，已拒绝导入。`)
      continue
    }
    const payload = files[entry.file]
    if (!payload) {
      errors.push(`图片资源 ${entry.id} 在备份中缺失。`)
      continue
    }
    if (typeof entry.size === 'number' && payload.byteLength !== entry.size) {
      errors.push(`图片资源 ${entry.id} 大小不匹配，文件可能已损坏。`)
      continue
    }
    if (typeof entry.checksum === 'string' && checksum(payload) !== entry.checksum) {
      errors.push(`图片资源 ${entry.id} 校验值不匹配。`)
    }
  }
  if (typeof manifest.counts?.images === 'number' && manifest.counts.images !== imageEntries.length) {
    errors.push('清单中的图片数量与资源索引不一致，备份不完整。')
  }

  const drafts: Record<string, string> = {}
  if (isRecord(data.drafts)) {
    for (const [key, value] of Object.entries(data.drafts)) {
      if (key.startsWith('mindspace.noteDraft.') && typeof value === 'string') drafts[key] = value
    }
  }
  const preferences = parsePreferences(data.preferences)

  const referenced = collectReferencedImageIds(validation.snapshot, drafts)
  const available = new Set(imageEntries.map((item) => item.id))
  const missingImageIds = [...referenced].filter((id) => !available.has(id))
  if (missingImageIds.length) {
    warnings.push(`备份中有 ${missingImageIds.length} 张笔记引用的图片资源缺失，恢复后这些位置会显示占位提示。`)
  }
  if (manifest.integrity?.status && manifest.integrity.status !== 'ok') {
    warnings.push(`导出时已记录数据异常（${manifest.integrity.status}）：${(manifest.integrity.issues ?? []).slice(0, 2).join('；')}`)
  }
  if (manifest.origin && manifest.origin !== window.location.origin) {
    warnings.push(`该备份导出自 ${manifest.origin}，将完整替换当前 ${window.location.origin} 的数据。`)
  }

  if (errors.length) {
    return {
      ...failed(file, errors[0]),
      warnings,
      manifest,
      counts: manifest.counts,
      errors,
      snapshot: validation.snapshot,
      imageEntries,
      missingImageIds,
      drafts,
      preferences,
    }
  }

  return attachPayload(
    {
      ok: true,
      error: null,
      warnings,
      filename: file.name,
      fileSize: file.size,
      manifest,
      counts: manifest.counts,
      snapshot: validation.snapshot,
      preferences,
      drafts,
      imageEntries,
      missingImageIds,
      errors: [],
    },
    files,
  )
}

/* ---------- restore ---------- */

export interface RestoreOptions {
  inspection: BackupInspection
  /** Live Pinia state, captured before any write, for rollback. */
  captureCurrent: () => WorkspaceSnapshot
  /** Replaces every store ref at once; deep watchers persist it. */
  applySnapshot: (snapshot: WorkspaceSnapshot, preferences: Preferences) => void
  onProgress?: ProgressFn
}

export interface RestoreOutcome {
  ok: boolean
  error: string | null
  rolledBack: boolean
  counts: BackupCounts | null
}

function imageRecordsFromZip(inspection: BackupInspection): StoredImage[] {
  return inspection.imageEntries.map((entry) => {
    const bytes = filesBytes(inspection, entry.file)
    if (!bytes.byteLength && Number(entry.size) > 0) {
      throw new Error(`图片资源 ${entry.id} 无法从备份中读取。`)
    }
    const mime = entry.mime || 'application/octet-stream'
    return {
      id: entry.id,
      blob: toBlob(bytes, mime),
      mime,
      width: Number(entry.width) || 0,
      height: Number(entry.height) || 0,
      size: Number(entry.size) || bytes.byteLength,
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString(),
    }
  })
}

export async function restoreBackup(options: RestoreOptions): Promise<RestoreOutcome> {
  const { inspection, captureCurrent, applySnapshot, onProgress } = options
  if (!inspection.ok || !inspection.snapshot || !inspection.preferences || !inspection.manifest) {
    return { ok: false, error: inspection.error ?? '备份未通过校验。', rolledBack: false, counts: null }
  }

  // 1) Capture EVERYTHING before touching any storage.
  await tick(onProgress, '保存当前数据用于异常回滚', 6)
  const rawStorage = captureRawStorage()
  const previousDrafts = readDrafts()
  const previousPreferences = loadPreferences()
  const previousStore = captureCurrent()
  let previousImages: StoredImage[] = []
  try {
    previousImages = await listStoredImages()
  } catch {
    previousImages = []
  }

  let localStorageTouched = false
  try {
    // 2) Write business envelopes first (synchronous, already validated).
    await tick(onProgress, '写入任务 / 项目 / 笔记 / 灵感', 24)
    if (!writeSnapshot(inspection.snapshot)) {
      throw new Error('本地存储写入失败，可能是存储空间不足。')
    }
    localStorageTouched = true

    // 3) Preferences + drafts.
    savePreferences(inspection.preferences)
    writeDrafts(inspection.drafts)

    // 4) Images: one atomic IndexedDB transaction (clear + add).
    await tick(onProgress, `写入 ${inspection.imageEntries.length} 个图片资源`, 52)
    await replaceAllImages(imageRecordsFromZip(inspection))

    // 5) Replace the reactive state last. Every derived getter, the dashboard
    //    and all five modules pick up the restored data immediately.
    await tick(onProgress, '重新载入界面数据', 82)
    const restoredPreferences: Preferences = {
      ...inspection.preferences,
      lastRestoreAt: new Date().toISOString(),
    }
    applySnapshot(inspection.snapshot, restoredPreferences)
    applyUiPreferences(restoredPreferences.ui)
    savePreferences(restoredPreferences)
    clearImageUrlCache()
    await tick(onProgress, '恢复完成', 100)
    return { ok: true, error: null, rolledBack: false, counts: inspection.counts }
  } catch (error) {
    // 6) Rollback EVERY layer independently. A single failing layer must not
    //    prevent the remaining ones from being restored — with one big
    //    try/catch the first failure used to skip all subsequent rollbacks.
    const rollbackFailures: string[] = []
    try {
      if (localStorageTouched) restoreRawStorage(rawStorage)
    } catch {
      rollbackFailures.push('本地存储')
    }
    try {
      writeDrafts(previousDrafts)
    } catch {
      rollbackFailures.push('编辑器草稿')
    }
    try {
      savePreferences(previousPreferences)
    } catch {
      rollbackFailures.push('界面偏好')
    }
    try {
      await replaceAllImages(previousImages)
    } catch {
      rollbackFailures.push('图片资源')
    }
    try {
      applySnapshot(previousStore, previousPreferences)
      applyUiPreferences(previousPreferences.ui)
    } catch {
      rollbackFailures.push('界面状态')
    }
    const rollbackOk = rollbackFailures.length === 0
    const message = error instanceof Error ? error.message : '恢复过程中发生未知错误。'
    return {
      ok: false,
      error: rollbackOk
        ? `${message} 已自动回滚到恢复前的数据。`
        : `${message} 已回滚业务数据与界面状态；${rollbackFailures.join('、')}回滚失败，请使用恢复前自动下载的临时备份重新导入。`,
      rolledBack: rollbackOk,
      counts: null,
    }
  }
}
