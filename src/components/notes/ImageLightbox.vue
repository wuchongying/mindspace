<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { closeImagePreview, useImagePreview } from '@/composables/useImagePreview'
import { getImageStrict } from '@/utils/imageStorage'

/** Phase 8 — shared image preview layer.
 *
 *  Mounted once at the app root. Both the read-only note reader and the
 *  Tiptap image NodeView open it through `openImagePreview()`, so there is
 *  exactly one implementation of zoom / pan / fit / teardown. The preview
 *  never touches the Tiptap document and uses its OWN object URL, so releasing
 *  it can never break the `blob:` URLs cached for the note body. */

const { state } = useImagePreview()

type Status = 'loading' | 'ready' | 'error'

const status = ref<Status>('loading')
const errorMessage = ref('')
const src = ref('')
const naturalWidth = ref(0)
const naturalHeight = ref(0)
const scale = ref(1)
const fitScale = ref(1)
const offsetX = ref(0)
const offsetY = ref(0)
const viewW = ref(0)
const viewH = ref(0)
const dragging = ref(false)
const isFit = ref(true)
const stageRef = ref<HTMLElement | null>(null)
const imgRef = ref<HTMLImageElement | null>(null)

const ZOOM_STEP = 1.25
const MAX_FIT_UPSCALE = 2
const PAD_X = 48
const PAD_TOP = 64
const PAD_BOTTOM = 104

let objectUrl: string | null = null
let loadSeq = 0
let savedBodyOverflow = ''
let attached = false
let wheelTarget: HTMLElement | null = null
let dragStart = { x: 0, y: 0, offsetX: 0, offsetY: 0 }

const percent = computed(() => `${Math.round(scale.value * 100)}%`)
const renderedW = computed(() => naturalWidth.value * scale.value)
const renderedH = computed(() => naturalHeight.value * scale.value)
const maxOffsetX = computed(() => Math.max(0, (renderedW.value - viewW.value) / 2))
const maxOffsetY = computed(() => Math.max(0, (renderedH.value - viewH.value) / 2))
const pannable = computed(() => maxOffsetX.value > 1 || maxOffsetY.value > 1)
const minScale = computed(() => Math.max(0.1, fitScale.value * 0.4))
const maxScale = computed(() => Math.max(4, fitScale.value * 4))
const imageStyle = computed(() => ({
  width: `${renderedW.value}px`,
  height: `${renderedH.value}px`,
  transform: `translate(${offsetX.value}px, ${offsetY.value}px)`,
}))

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function measure() {
  viewW.value = stageRef.value?.clientWidth ?? window.innerWidth
  viewH.value = stageRef.value?.clientHeight ?? window.innerHeight
}

/** Fit = never exceed the viewport; small images are enlarged a little so they
 *  are actually viewable, but never beyond 2x. 100% always means natural px. */
function computeFitScale() {
  if (!naturalWidth.value || !naturalHeight.value) return 1
  const availableW = Math.max(80, viewW.value - PAD_X * 2)
  const availableH = Math.max(80, viewH.value - PAD_TOP - PAD_BOTTOM)
  const raw = Math.min(availableW / naturalWidth.value, availableH / naturalHeight.value)
  return clamp(raw, 0.02, MAX_FIT_UPSCALE)
}

function clampOffsets() {
  offsetX.value = clamp(offsetX.value, -maxOffsetX.value, maxOffsetX.value)
  offsetY.value = clamp(offsetY.value, -maxOffsetY.value, maxOffsetY.value)
}

function fit(recompute = true) {
  if (recompute) measure()
  fitScale.value = computeFitScale()
  scale.value = fitScale.value
  offsetX.value = 0
  offsetY.value = 0
  isFit.value = true
}

function applyScale(next: number) {
  const clamped = clamp(next, minScale.value, maxScale.value)
  if (Math.abs(clamped - scale.value) < 0.0001) return
  const ratio = clamped / scale.value
  offsetX.value *= ratio
  offsetY.value *= ratio
  scale.value = clamped
  isFit.value = false
  clampOffsets()
}

function zoomIn() {
  if (status.value !== 'ready') return
  applyScale(scale.value * ZOOM_STEP)
}
function zoomOut() {
  if (status.value !== 'ready') return
  applyScale(scale.value / ZOOM_STEP)
}
/** One-click restore to the initial fit size (also bound to the percent label). */
function reset() {
  if (status.value !== 'ready') return
  scale.value = fitScale.value
  offsetX.value = 0
  offsetY.value = 0
  isFit.value = true
}
/** Re-measure the current viewport and fit the whole image into it. */
function fitToScreen() {
  if (status.value !== 'ready') return
  fit(true)
}

function onImageLoad() {
  const img = imgRef.value
  naturalWidth.value = img?.naturalWidth ?? 0
  naturalHeight.value = img?.naturalHeight ?? 0
  if (!naturalWidth.value || !naturalHeight.value) {
    status.value = 'error'
    errorMessage.value = '图片解码失败，文件可能已损坏。'
    return
  }
  status.value = 'ready'
  fit(true)
  if (state.initial === 'zoom') {
    zoomIn()
    zoomIn()
  }
}

function onImageError() {
  status.value = 'error'
  errorMessage.value = '图片加载失败，请重新打开或检查该图片资源。'
}

function onImageDblClick() {
  zoomIn()
}

function onWheel(event: WheelEvent) {
  if (!state.open || status.value !== 'ready') return
  event.preventDefault()
  event.stopPropagation()
  if (event.deltaY < 0) zoomIn()
  else if (event.deltaY > 0) zoomOut()
}

function onPointerDown(event: PointerEvent) {
  if (!pannable.value || event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()
  dragging.value = true
  dragStart = { x: event.clientX, y: event.clientY, offsetX: offsetX.value, offsetY: offsetY.value }
  try {
    imgRef.value?.setPointerCapture(event.pointerId)
  } catch {
    // Pointer capture is best-effort; movement still works without it.
  }
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value) return
  event.preventDefault()
  offsetX.value = dragStart.offsetX + (event.clientX - dragStart.x)
  offsetY.value = dragStart.offsetY + (event.clientY - dragStart.y)
  clampOffsets()
}

function onPointerUp() {
  if (!dragging.value) return
  dragging.value = false
  clampOffsets()
}

function onKeydown(event: KeyboardEvent) {
  if (!state.open || event.key !== 'Escape') return
  event.preventDefault()
  // Registered in the capture phase: this stops other dialogs' window-level
  // Escape handlers from also firing (e.g. the note editor leave dialog).
  event.stopImmediatePropagation()
  close()
}

function onResize() {
  if (!state.open || status.value !== 'ready') return
  measure()
  if (isFit.value) fit(false)
  else clampOffsets()
}

function close() {
  closeImagePreview()
}

function releaseUrl() {
  if (objectUrl) {
    try {
      URL.revokeObjectURL(objectUrl)
    } catch {
      // Already revoked.
    }
    objectUrl = null
  }
  src.value = ''
}

async function loadImage() {
  const seq = ++loadSeq
  status.value = 'loading'
  errorMessage.value = ''
  naturalWidth.value = 0
  naturalHeight.value = 0
  scale.value = 1
  fitScale.value = 1
  offsetX.value = 0
  offsetY.value = 0
  dragging.value = false
  isFit.value = true
  releaseUrl()

  const id = state.imageId
  try {
    const record = await getImageStrict(id)
    // A rapid switch / close while the async read was in flight must never
    // replace the image currently on screen.
    if (seq !== loadSeq || !state.open) return
    if (!record?.blob) {
      status.value = 'error'
      errorMessage.value = '图片资源已丢失，可能已被清理，或该备份未包含此图片。'
      return
    }
    const url = URL.createObjectURL(record.blob)
    if (seq !== loadSeq || !state.open) {
      URL.revokeObjectURL(url)
      return
    }
    objectUrl = url
    src.value = url
  } catch {
    if (seq !== loadSeq || !state.open) return
    status.value = 'error'
    errorMessage.value =
      '无法读取本地图片库（IndexedDB）。请检查浏览器存储权限，或关闭占用存储的其他标签页后重试。'
  }
}

function attach() {
  if (attached) return
  attached = true
  savedBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeydown, true)
  window.addEventListener('resize', onResize)
  wheelTarget = stageRef.value
  wheelTarget?.addEventListener('wheel', onWheel, { passive: false })
}

function detach() {
  if (!attached) return
  attached = false
  document.body.style.overflow = savedBodyOverflow
  window.removeEventListener('keydown', onKeydown, true)
  window.removeEventListener('resize', onResize)
  wheelTarget?.removeEventListener('wheel', onWheel)
  wheelTarget = null
  loadSeq += 1
  releaseUrl()
  dragging.value = false
  status.value = 'loading'
  errorMessage.value = ''
  naturalWidth.value = 0
  naturalHeight.value = 0
  offsetX.value = 0
  offsetY.value = 0
}

watch(
  () => [state.open, state.token] as const,
  async ([open]) => {
    if (!open) {
      detach()
      return
    }
    attach()
    await loadImage()
  },
  { flush: 'post' },
)

onBeforeUnmount(detach)
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox-fade">
      <div
        v-if="state.open"
        class="lightbox"
        data-testid="image-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="图片预览"
        @click.self="close"
      >
        <div ref="stageRef" class="lightbox__stage" @click.self="close">
          <div class="lightbox__hint">滚轮缩放 · 双击放大 · 拖拽查看</div>

          <div v-if="status === 'loading'" class="lightbox__status" @click.stop>
            <span class="lightbox__spinner" aria-hidden="true"></span>
            <span>正在载入图片…</span>
          </div>

          <div
            v-else-if="status === 'error'"
            class="lightbox__status lightbox__status--error"
            data-testid="lightbox-error"
            @click.stop
          >
            <AppIcon name="alert" :size="22" />
            <strong>图片无法显示</strong>
            <span>{{ errorMessage }}</span>
          </div>

          <img
            v-show="status === 'ready'"
            ref="imgRef"
            class="lightbox__img"
            :class="{ 'is-pannable': pannable, 'is-dragging': dragging }"
            :src="src || undefined"
            :alt="state.alt || '笔记图片'"
            :style="imageStyle"
            draggable="false"
            data-testid="lightbox-img"
            @load="onImageLoad"
            @error="onImageError"
            @click.stop
            @dblclick.stop.prevent="onImageDblClick"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
            @lostpointercapture="dragging = false"
          />
        </div>

        <button
          class="lightbox__close"
          type="button"
          title="关闭预览（ESC）"
          aria-label="关闭图片预览"
          data-testid="lightbox-close"
          @click.stop="close"
        >
          <AppIcon name="close" :size="20" />
        </button>

        <div class="lightbox__toolbar" role="toolbar" aria-label="图片缩放工具栏" @click.stop>
          <button
            class="lightbox__btn"
            type="button"
            title="缩小"
            aria-label="缩小"
            data-testid="lightbox-zoom-out"
            @click="zoomOut"
          >
            <AppIcon name="minus" :size="18" />
          </button>
          <button
            class="lightbox__percent"
            type="button"
            title="点击恢复到初始尺寸"
            data-testid="lightbox-percent"
            @click="reset"
          >{{ percent }}</button>
          <button
            class="lightbox__btn"
            type="button"
            title="放大"
            aria-label="放大"
            data-testid="lightbox-zoom-in"
            @click="zoomIn"
          >
            <AppIcon name="plus" :size="18" />
          </button>
          <span class="lightbox__sep" aria-hidden="true"></span>
          <button
            class="lightbox__btn"
            type="button"
            title="恢复初始尺寸"
            aria-label="恢复初始尺寸"
            data-testid="lightbox-reset"
            @click="reset"
          >
            <AppIcon name="restore" :size="17" />
          </button>
          <button
            class="lightbox__btn"
            type="button"
            title="适应屏幕"
            aria-label="适应屏幕"
            data-testid="lightbox-fit"
            @click="fitToScreen"
          >
            <AppIcon name="maximize" :size="17" />
          </button>
          <span class="lightbox__sep" aria-hidden="true"></span>
          <button
            class="lightbox__btn"
            type="button"
            title="关闭预览"
            aria-label="关闭预览"
            data-testid="lightbox-toolbar-close"
            @click="close"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(13, 25, 47, 0.9);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.lightbox__stage {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.lightbox__hint {
  position: absolute;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.62);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
  pointer-events: none;
}
.lightbox__img {
  display: block;
  max-width: none;
  max-height: none;
  flex-shrink: 0;
  border-radius: 6px;
  background: #fff;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.42);
  user-select: none;
  -webkit-user-drag: none;
  touch-action: none;
  cursor: default;
  will-change: transform;
}
.lightbox__img.is-pannable {
  cursor: grab;
}
.lightbox__img.is-dragging {
  cursor: grabbing;
}
.lightbox__status {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  max-width: min(90vw, 420px);
  padding: 30px 34px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--r-lg);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.82);
  font-size: 12.5px;
  line-height: 1.7;
  text-align: center;
}
.lightbox__status strong {
  font-size: 15px;
  font-weight: 700;
}
.lightbox__status--error svg {
  color: #ff9d9d;
}
.lightbox__status--error span {
  color: rgba(255, 255, 255, 0.6);
}
.lightbox__spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(255, 255, 255, 0.22);
  border-top-color: var(--brand);
  border-radius: 50%;
  animation: lightbox-spin 0.75s linear infinite;
}
@keyframes lightbox-spin {
  to { transform: rotate(360deg); }
}

.lightbox__close {
  position: absolute;
  top: 18px;
  right: 20px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  transition: background 0.18s var(--ease), transform 0.18s var(--ease);
}
.lightbox__close:hover {
  background: rgba(255, 255, 255, 0.18);
  transform: rotate(90deg);
}
.lightbox__toolbar {
  position: absolute;
  bottom: 26px;
  left: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 14px;
  background: rgba(28, 42, 68, 0.86);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.3);
  transform: translateX(-50%);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
.lightbox__btn,
.lightbox__percent {
  display: grid;
  place-items: center;
  height: 34px;
  border-radius: 9px;
  color: rgba(255, 255, 255, 0.86);
  font-size: 12.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  transition: background 0.16s var(--ease), color 0.16s var(--ease);
}
.lightbox__btn {
  width: 34px;
}
.lightbox__percent {
  min-width: 62px;
  padding: 0 8px;
}
.lightbox__btn:hover,
.lightbox__percent:hover {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
}
.lightbox__btn:active {
  background: var(--brand);
}
.lightbox__sep {
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: rgba(255, 255, 255, 0.16);
}
.lightbox-fade-enter-active,
.lightbox-fade-leave-active {
  transition: opacity 0.18s var(--ease);
}
.lightbox-fade-enter-from,
.lightbox-fade-leave-to {
  opacity: 0;
}

@media (max-width: 560px) {
  .lightbox__hint {
    top: 14px;
    font-size: 10.5px;
  }
  .lightbox__close {
    top: 12px;
    right: 12px;
  }
  .lightbox__toolbar {
    bottom: 16px;
    gap: 2px;
  }
  .lightbox__btn,
  .lightbox__percent {
    height: 32px;
  }
  .lightbox__btn {
    width: 32px;
  }
  .lightbox__percent {
    min-width: 54px;
  }
}
</style>
