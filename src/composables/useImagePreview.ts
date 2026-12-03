import { reactive } from 'vue'

/** One shared, transient UI state for the note image lightbox.
 *
 *  This is deliberately a module-level singleton rather than a Pinia store:
 *  the Tiptap image NodeView is a plain-DOM object (not a Vue component), so
 *  it must be able to open the very same preview layer as the read-only reader.
 *  It holds NO business data and is never persisted. */

export type ImagePreviewInitial = 'fit' | 'zoom'

export interface ImagePreviewRequest {
  imageId: string
  alt?: string
  initial?: ImagePreviewInitial
}

interface ImagePreviewState {
  open: boolean
  imageId: string
  alt: string
  initial: ImagePreviewInitial
  /** Incremented on every open so async Blob reads from a previous image
   *  can never overwrite the one currently being displayed. */
  token: number
}

const state = reactive<ImagePreviewState>({
  open: false,
  imageId: '',
  alt: '',
  initial: 'fit',
  token: 0,
})

export function openImagePreview(request: ImagePreviewRequest): void {
  if (!request.imageId) return
  state.imageId = request.imageId
  state.alt = request.alt ?? ''
  state.initial = request.initial ?? 'fit'
  state.token += 1
  state.open = true
}

export function closeImagePreview(): void {
  if (!state.open) return
  state.open = false
  state.imageId = ''
  state.alt = ''
  state.initial = 'fit'
}

export function useImagePreview() {
  return { state, openImagePreview, closeImagePreview }
}
