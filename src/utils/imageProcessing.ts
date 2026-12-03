import { IMAGE_MAX_DIMENSION, IMAGE_MAX_FILE_SIZE, IMAGE_MAX_STORED_SIZE } from '@/config/notes'

/** Validation + downscaling for local images. A note only stores a resource id,
 *  but a 12 MB phone photo would still waste IndexedDB space, so anything
 *  large is re-encoded to WebP/JPEG at a sane resolution before being saved. */

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.has(file.type)) {
    return `不支持「${file.type || '未知格式'}」，请选择 PNG / JPG / WebP / GIF 图片`
  }
  if (file.size > IMAGE_MAX_FILE_SIZE) {
    return `图片超过 ${Math.round(IMAGE_MAX_FILE_SIZE / 1024 / 1024)} MB，请压缩后再插入`
  }
  if (file.size === 0) return '图片文件为空，请重新选择'
  return null
}

interface LoadedBitmap {
  image: HTMLImageElement
  url: string
  width: number
  height: number
}

function loadBitmap(file: File): Promise<LoadedBitmap> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      if (!image.naturalWidth || !image.naturalHeight) {
        URL.revokeObjectURL(url)
        reject(new Error('无法读取图片尺寸'))
        return
      }
      resolve({ image, url, width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('图片解码失败，文件可能已损坏'))
    }
    image.src = url
  })
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), type, quality)
    } catch {
      resolve(null)
    }
  })
}

function scale(width: number, height: number, ratio: number): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  }
}

export interface PreparedImage {
  blob: Blob
  mime: string
  width: number
  height: number
}

/** Returns a storage-friendly Blob while preserving the original aspect ratio.
 *  Small images are kept byte-for-byte; animated GIFs are never re-encoded. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const loaded = await loadBitmap(file)
  const { image, url, width, height } = loaded
  try {
    const needsResize = Math.max(width, height) > IMAGE_MAX_DIMENSION
    // Small files keep their exact bytes (including PNG transparency).
    if (!needsResize && file.size <= 400 * 1024) {
      return { blob: file, mime: file.type, width, height }
    }
    if (file.type === 'image/gif') {
      // Canvas would freeze the first frame; keep the animation as-is. Size is
      // already bounded by validateImageFile.
      return { blob: file, mime: 'image/gif', width, height }
    }

    const baseRatio = needsResize ? IMAGE_MAX_DIMENSION / Math.max(width, height) : 1
    const attempts = [
      { ratio: baseRatio, quality: 0.84 },
      { ratio: baseRatio * 0.72, quality: 0.72 },
      { ratio: baseRatio * 0.55, quality: 0.62 },
    ]
    let best: Blob | null = null
    let bestMime = 'image/webp'
    let bestSize = { width, height }
    for (const attempt of attempts) {
      const size = scale(width, height, attempt.ratio)
      const canvas = document.createElement('canvas')
      canvas.width = size.width
      canvas.height = size.height
      const ctx = canvas.getContext('2d')
      if (!ctx) break
      // White matte only matters for JPEG; WebP keeps transparency.
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, size.width, size.height)
      ctx.drawImage(image, 0, 0, size.width, size.height)
      let blob = await toBlob(canvas, 'image/webp', attempt.quality)
      let mime = 'image/webp'
      if (!blob || blob.type !== 'image/webp') {
        blob = await toBlob(canvas, 'image/jpeg', attempt.quality)
        mime = 'image/jpeg'
      }
      if (!blob) break
      best = blob
      bestMime = mime
      bestSize = size
      if (blob.size <= IMAGE_MAX_STORED_SIZE) break
    }
    if (!best) {
      // Canvas path failed (e.g. tainted image): fall back to the original file.
      return { blob: file, mime: file.type, width, height }
    }
    return { blob: best, mime: bestMime, width: bestSize.width, height: bestSize.height }
  } finally {
    URL.revokeObjectURL(url)
  }
}
