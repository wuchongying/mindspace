<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { hydrateImages } from '@/utils/imageStorage'
import { openImagePreview } from '@/composables/useImagePreview'
import { toReaderHtml } from '@/utils/noteRichText'

/** Read-only rendering of a rich note. The HTML is sanitized first, then every
 *  `img[data-image-id]` is resolved from IndexedDB into a displayable URL.
 *  Phase 8: images are clickable — single click previews at fit size, double
 *  click previews slightly zoomed. Event delegation keeps the v-html surface
 *  untouched, so nothing can mark the note as edited. */
const props = defineProps<{ html: string }>()
const root = ref<HTMLElement | null>(null)
const cleanHtml = computed(() => toReaderHtml(props.html))
const hasContent = computed(() => cleanHtml.value.trim().length > 0)

const CLICK_DELAY = 280
let clickTimer: number | null = null

function clearPendingClick() {
  if (clickTimer !== null) {
    window.clearTimeout(clickTimer)
    clickTimer = null
  }
}

/** Only fully hydrated images (blob: src) can be previewed. Pending / missing
 *  placeholders are deliberately ignored. */
function imageFromEvent(event: Event): { id: string; alt: string } | null {
  const target = event.target as HTMLElement | null
  const img = target?.closest('img[data-image-id]') as HTMLImageElement | null
  if (!img || !root.value?.contains(img)) return null
  const id = img.getAttribute('data-image-id') ?? ''
  const currentSrc = img.getAttribute('src') ?? ''
  if (!id || !currentSrc.startsWith('blob:')) return null
  return { id, alt: img.alt || '' }
}

function onClick(event: MouseEvent) {
  const found = imageFromEvent(event)
  if (!found) return
  event.preventDefault()
  clearPendingClick()
  const { id, alt } = found
  // Defer so a double click can cancel the single-click preview and open the
  // zoomed variant instead of flashing two different previews.
  clickTimer = window.setTimeout(() => {
    clickTimer = null
    openImagePreview({ imageId: id, alt, initial: 'fit' })
  }, CLICK_DELAY)
}

function onDblClick(event: MouseEvent) {
  const found = imageFromEvent(event)
  if (!found) return
  event.preventDefault()
  event.stopPropagation()
  clearPendingClick()
  openImagePreview({ imageId: found.id, alt: found.alt, initial: 'zoom' })
}

async function resolveImages() {
  await nextTick()
  await hydrateImages(root.value)
}

onMounted(resolveImages)
watch(cleanHtml, resolveImages)
onBeforeUnmount(clearPendingClick)
</script>

<template>
  <div
    v-if="hasContent"
    ref="root"
    class="note-prose note-rich"
    v-html="cleanHtml"
    @click="onClick"
    @dblclick="onDblClick"
  ></div>
  <div v-else class="reader-empty">
    <p>这篇笔记还没有正文。</p>
    <span>点击「编辑笔记」补充内容，支持标题、列表、加粗、图片与代码块。</span>
  </div>
</template>

<style scoped>
.reader-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 46px 16px 50px;
  text-align: center;
}
.reader-empty p {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink-2);
}
.reader-empty span {
  font-size: 12px;
  color: var(--ink-3);
}
</style>
