/** Local image persistence for rich notes.
 *
 *  Images are stored as Blobs in IndexedDB — never as Base64 inside the note
 *  payload in localStorage. A note's HTML only keeps a stable resource id
 *  (`mindspace:image/<id>`); at render time the Blob is resolved to a short
 *  lived object URL purely for display. Object URLs are therefore a *render*
 *  mechanism, not the persistence mechanism: after a reload the id is still
 *  there and the Blob is read again from IndexedDB. */

export interface StoredImage {
  id: string
  blob: Blob
  mime: string
  width: number
  height: number
  size: number
  createdAt: string
}

export const IMAGE_DB_NAME = 'mindspace.images'
export const IMAGE_DB_STORE = 'images'
const DB_NAME = IMAGE_DB_NAME
const DB_VERSION = 1
const STORE = IMAGE_DB_STORE

let dbPromise: Promise<IDBDatabase> | null = null

/** Object URLs survive for the session; one per image id, shared by editor,
 *  reader and list previews so we never create hundreds of duplicate URLs. */
const urlCache = new Map<string, string>()

const OPEN_TIMEOUT_MS = 8000
const OPEN_TIMEOUT_MESSAGE =
  '本地图片库响应超时（IndexedDB 可能被其他标签页占用）。请关闭其他标签页或检查浏览器存储权限后重试。'

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB，无法保存图片'))
      return
    }
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION)
    } catch (error) {
      reject(error)
      return
    }
    // Phase 7: never let a blocked/silent IDB open hang an async action forever.
    // A rejected open surfaces as a normal error toast / export error banner.
    const timer = setTimeout(() => reject(new Error(OPEN_TIMEOUT_MESSAGE)), OPEN_TIMEOUT_MS)
    const clear = () => clearTimeout(timer)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => {
      clear()
      resolve(request.result)
    }
    request.onerror = () => {
      clear()
      reject(request.error ?? new Error('IndexedDB 打开失败'))
    }
    request.onblocked = () => {
      clear()
      reject(new Error('IndexedDB 被其他标签页占用'))
    }
  }).catch((error) => {
    dbPromise = null
    throw error
  })
  return dbPromise
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode)
        const request = action(transaction.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('IndexedDB 操作失败'))
        transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB 事务失败'))
        // Phase 7: an aborted transaction (e.g. the page was navigated away)
        // must settle the promise instead of leaving it pending forever.
        transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB 事务被中止'))
      }),
  )
}

let sequence = 0
export function makeImageId(): string {
  sequence += 1
  return `img-${Date.now().toString(36)}-${sequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

export interface ImageMeta {
  blob: Blob
  mime: string
  width: number
  height: number
}

/** Writes a prepared (already validated + compressed) image. */
export async function saveImage(meta: ImageMeta): Promise<StoredImage> {
  const record: StoredImage = {
    id: makeImageId(),
    blob: meta.blob,
    mime: meta.mime,
    width: meta.width,
    height: meta.height,
    size: meta.blob.size,
    createdAt: new Date().toISOString(),
  }
  await run('readwrite', (store) => store.add(record) as IDBRequest<IDBValidKey>)
  return record
}

/** Phase 8: strict single-image read. The preview layer needs to tell a
 *  missing resource apart from a broken IndexedDB connection. */
export async function getImageStrict(id: string): Promise<StoredImage | undefined> {
  if (!id) return undefined
  return await run<StoredImage | undefined>('readonly', (store) => store.get(id) as IDBRequest<StoredImage | undefined>)
}

export async function getImage(id: string): Promise<StoredImage | undefined> {
  try {
    return await getImageStrict(id)
  } catch {
    return undefined
  }
}

export async function listImageIds(): Promise<string[]> {
  try {
    const keys = await run<IDBValidKey[]>('readonly', (store) => store.getAllKeys())
    return keys.map(String)
  } catch {
    return []
  }
}

/** Phase 6: full record read for backup export. */
export async function listStoredImages(): Promise<StoredImage[]> {
  try {
    const rows = await run<StoredImage[]>('readonly', (store) => store.getAll())
    return Array.isArray(rows) ? rows.filter((row) => row && typeof row.id === 'string') : []
  } catch {
    return []
  }
}

/** Phase 7: strict reads for places where "silently zero images" would be
 *  unsafe. A failed IndexedDB read must fail the backup (or show a warning)
 *  instead of producing a ZIP that looks complete but has no pictures. */
export async function listStoredImagesStrict(): Promise<StoredImage[]> {
  const rows = await run<StoredImage[]>('readonly', (store) => store.getAll())
  return Array.isArray(rows) ? rows.filter((row) => row && typeof row.id === 'string') : []
}

export async function listImageIdsStrict(): Promise<string[]> {
  const keys = await run<IDBValidKey[]>('readonly', (store) => store.getAllKeys())
  return keys.map(String)
}

/** Phase 6: atomic replacement used by restore. `clear` + every `add` live in
 *  one transaction, so a failure rolls the whole image store back by itself. */
export async function replaceAllImages(records: StoredImage[]): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite')
    const store = transaction.objectStore(STORE)
    store.clear()
    for (const record of records) {
      if (!record || typeof record.id !== 'string' || !IMAGE_ID_PATTERN.test(record.id)) continue
      store.add(record)
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('写入图片资源失败'))
    transaction.onabort = () => reject(transaction.error ?? new Error('图片事务被中止'))
  })
  clearImageUrlCache()
}

const IMAGE_ID_PATTERN = /^[A-Za-z0-9_-]+$/

/** Releases every cached object URL. Called on restore so a resource id that
 *  now points at a different Blob can never keep showing the old image. */
export function clearImageUrlCache(): number {
  let released = 0
  for (const url of urlCache.values()) {
    try {
      URL.revokeObjectURL(url)
      released += 1
    } catch {
      // Already revoked — harmless.
    }
  }
  urlCache.clear()
  return released
}

/** Removes resources no longer referenced by any note. Revokes cached URLs. */
export async function deleteImages(ids: string[]): Promise<void> {
  const unique = [...new Set(ids)].filter(Boolean)
  if (!unique.length) return
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite')
      const store = transaction.objectStore(STORE)
      for (const id of unique) store.delete(id)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('清理图片失败'))
      transaction.onabort = () => reject(transaction.error ?? new Error('清理图片事务被中止'))
    })
  } catch {
    return
  }
  for (const id of unique) {
    const cached = urlCache.get(id)
    if (cached) {
      URL.revokeObjectURL(cached)
      urlCache.delete(id)
    }
  }
}

/** Garbage-collects images that are not referenced by the supplied id set.
 *  Called after a note is deleted / saved / an unsaved draft is discarded. */
export async function pruneUnusedImages(keepIds: Set<string>): Promise<void> {
  const stored = await listImageIds()
  const orphaned = stored.filter((id) => !keepIds.has(id))
  if (orphaned.length) await deleteImages(orphaned)
}

/** Resolves a resource id to a displayable object URL. Returns null when the
 *  Blob is missing (deleted / storage cleared), so the UI can show a fallback. */
export async function resolveImageUrl(id: string): Promise<string | null> {
  const cached = urlCache.get(id)
  if (cached) return cached
  const record = await getImage(id)
  if (!record) return null
  try {
    const url = URL.createObjectURL(record.blob)
    urlCache.set(id, url)
    return url
  } catch {
    return null
  }
}

/** Replaces an unresolvable image with a visible, self-explanatory placeholder
 *  instead of leaving a broken-image icon. */
function showMissing(img: HTMLImageElement, message: string) {
  const fallback = document.createElement('div')
  fallback.className = 'note-prose__image-missing'
  fallback.textContent = message
  img.replaceWith(fallback)
}

/** Patches every `img` in a rendered DOM subtree with its IndexedDB Blob.
 *  Used by the read-only rich content renderer. */
export async function hydrateImages(root: HTMLElement | null): Promise<void> {
  if (!root) return
  const images = Array.from(root.querySelectorAll('img[data-image-id]')) as HTMLImageElement[]
  await Promise.all(
    images.map(async (img) => {
      const id = img.getAttribute('data-image-id') ?? ''
      // Drop the placeholder scheme before resolving so the browser never
      // fires a spurious error event for a URL it cannot load.
      img.removeAttribute('src')
      img.onerror = null
      img.classList.remove('is-loaded', 'is-missing')
      img.classList.add('is-pending')
      const url = await resolveImageUrl(id)
      if (url) {
        img.src = url
        img.classList.remove('is-pending')
        img.classList.add('is-loaded')
        img.onerror = () => {
          if (img.getAttribute('src') === url) showMissing(img, '图片加载失败')
        }
      } else {
        showMissing(img, '图片资源已丢失，可能已被清理')
      }
    }),
  )
}
