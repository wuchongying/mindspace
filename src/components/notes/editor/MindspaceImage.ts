import { Image } from '@tiptap/extension-image'
import type { NodeViewRendererProps } from '@tiptap/core'
import { resolveImageUrl } from '@/utils/imageStorage'
import { imageIdFromSrc } from '@/utils/noteRichText'
import { openImagePreview } from '@/composables/useImagePreview'

/** A Tiptap image node that knows about MINDSPACE's IndexedDB resources.
 *
 *  The document only holds `src="mindspace:image/<id>"` + `data-image-id`.
 *  A plain-DOM NodeView resolves the Blob at render time, shows a loading /
 *  missing state, and exposes an explicit "删除图片" button (in addition to
 *  selecting the node and pressing Backspace / Delete). Keeping the resolved
 *  object URL inside the NodeView (instead of mutating ProseMirror's DOM)
 *  means the editor never loses an image after a transaction. */
export const MindspaceImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      imageId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-image-id'),
        renderHTML: (attributes) =>
          attributes.imageId ? { 'data-image-id': attributes.imageId } : {},
      },
    }
  },
  parseHTML() {
    // Persisted images keep `data-image-id`; their `src` is stripped before the
    // HTML is parsed, so this rule must not require a src attribute.
    return [{ tag: 'img[data-image-id]' }, { tag: 'img[src]' }]
  },
  addNodeView() {
    return (props: NodeViewRendererProps) => createImageNodeView(props)
  },
})

function createImageNodeView(props: NodeViewRendererProps) {
  const dom = document.createElement('div')
  dom.className = 'rte-image'
  dom.setAttribute('data-type', 'mindspace-image')

  const frame = document.createElement('div')
  frame.className = 'rte-image__frame'
  dom.appendChild(frame)

  const img = document.createElement('img')
  img.className = 'rte-image__img'
  img.draggable = false

  const state = document.createElement('div')
  state.className = 'rte-image__state'
  const dot = document.createElement('span')
  dot.className = 'rte-image__dot'
  const stateText = document.createElement('span')
  state.append(dot, stateText)

  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'rte-image__remove'
  remove.textContent = '删除图片'
  remove.setAttribute('contenteditable', 'false')
  remove.addEventListener('mousedown', (event) => event.preventDefault())
  remove.addEventListener('click', (event) => {
    event.preventDefault()
    event.stopPropagation()
    const position = props.getPos()
    if (typeof position !== 'number') return
    const view = props.editor.view
    view.dispatch(view.state.tr.delete(position, position + currentNode.nodeSize))
    view.focus()
  })
  dom.appendChild(remove)

  const hint = document.createElement('span')
  hint.className = 'rte-image__hint'
  hint.textContent = '双击放大预览'
  hint.setAttribute('contenteditable', 'false')
  dom.appendChild(hint)

  let currentNode = props.node
  let loadedKey = ''

  /** Phase 8: single click must stay with ProseMirror (node selection), so the
   *  editor uses double click to open the shared preview. All of this happens
   *  outside the ProseMirror document — no transaction, no dirty state. */
  function onDoubleClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null
    if (target?.closest('.rte-image__remove')) return
    const id =
      (currentNode.attrs.imageId as string | null) ??
      imageIdFromSrc(currentNode.attrs.src as string | null)
    if (!id) return
    event.preventDefault()
    event.stopPropagation()
    openImagePreview({
      imageId: id,
      alt: String(currentNode.attrs.alt ?? ''),
      initial: 'zoom',
    })
  }
  dom.addEventListener('dblclick', onDoubleClick)

  function setState(message: string, isError = false) {
    stateText.textContent = message
    state.classList.toggle('is-error', isError)
    dot.style.display = isError ? 'none' : ''
    if (frame.firstChild !== state) {
      frame.replaceChildren(state)
    }
  }

  function showImage(url: string, alt: string) {
    img.src = url
    img.alt = alt
    if (frame.firstChild !== img) frame.replaceChildren(img)
  }

  async function load(id: string | null, fallbackSrc: string | null, alt: string) {
    const key = `${id ?? fallbackSrc ?? ''}`
    if (key === loadedKey && frame.firstChild === img) return
    loadedKey = key
    if (id) {
      setState('正在载入图片…')
      const url = await resolveImageUrl(id)
      // The node may have been replaced while the async read was in flight.
      if (loadedKey !== key) return
      if (url) {
        showImage(url, alt)
        return
      }
      setState('图片资源已丢失，可能已被清理', true)
      return
    }
    if (fallbackSrc && /^(https?:\/\/|blob:)/i.test(fallbackSrc)) {
      showImage(fallbackSrc, alt)
      return
    }
    setState('图片无法显示', true)
  }

  function sync(node: typeof props.node) {
    currentNode = node
    const id = (node.attrs.imageId as string | null) ?? imageIdFromSrc(node.attrs.src as string | null)
    const alt = String(node.attrs.alt ?? '')
    void load(id, (node.attrs.src as string | null) ?? null, alt)
  }

  sync(props.node)

  return {
    dom,
    update(node: typeof props.node) {
      if (node.type.name !== 'image') return false
      sync(node)
      return true
    },
    selectNode() {
      dom.classList.add('is-selected')
    },
    deselectNode() {
      dom.classList.remove('is-selected')
    },
    /** The NodeView owns all of its DOM (loading state, remove button, hover
     *  hint, resolved blob URL, selection outline). Without this,
     *  ProseMirror's DOMObserver re-parses those internal mutations as document
     *  edits and emits a phantom `onUpdate` — simply clicking an image used to
     *  mark the whole note as unsaved and trigger a draft autosave. */
    ignoreMutation() {
      return true
    },
    stopEvent(event: Event) {
      const target = event.target as HTMLElement | null
      // Let ProseMirror handle single clicks (node selection), but keep the
      // double click entirely for the preview layer.
      if (event.type === 'dblclick') return true
      return !!target?.closest('.rte-image__remove')
    },
    destroy() {
      loadedKey = ''
      dom.removeEventListener('dblclick', onDoubleClick)
    },
  }
}
