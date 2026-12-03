<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import AppIcon from '@/components/AppIcon.vue'
import { MindspaceImage } from './MindspaceImage'
import { prepareImage, validateImageFile } from '@/utils/imageProcessing'
import { saveImage } from '@/utils/imageStorage'
import {
  htmlToPlainText,
  imageSrc,
  isRichContentEmpty,
  normalizeSavedHtml,
  toEditorHtml,
} from '@/utils/noteRichText'

/** Standalone rich-text editor. Kept independent of the note page so it can be
 *  reused later. All formatting commands are real Tiptap commands; images are
 *  written to IndexedDB first and only a resource id enters the document. */
const props = withDefaults(
  defineProps<{
    initialHtml?: string
    placeholder?: string
  }>(),
  {
    initialHtml: '',
    placeholder: '开始写点什么……支持标题、列表、加粗、引用、代码块，也可以直接拖入或粘贴图片。',
  },
)

const emit = defineEmits<{
  dirty: []
  'image-error': [message: string]
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const linkOpen = ref(false)
const linkDraft = ref('')
const inserting = ref(false)
/** Toolbar state must be re-evaluated after every transaction / selection. */
const tick = ref(0)

function bump() {
  tick.value += 1
}

function active(name: string, attributes?: Record<string, unknown>): boolean {
  void tick.value
  return editor.value?.isActive(name, attributes) ?? false
}

function canCommand(name: 'undo' | 'redo'): boolean {
  void tick.value
  const instance = editor.value
  if (!instance) return false
  return name === 'undo' ? instance.can().undo() : instance.can().redo()
}

/** Tiptap 3's StarterKit bundles the `TrailingNode` plugin: the first time the
 *  editor receives focus it appends an empty paragraph to the document. That is
 *  structural normalisation, not a user edit. Without this guard, simply
 *  clicking an image (to select it or open its preview) marks the whole note
 *  as unsaved and writes a draft. `dirty` must follow real content changes. */
function contentSignature(html: string): string {
  return html.replace(/(?:<p>(?:\s|<br[^>]*>)*<\/p>\s*)+$/gi, '').trim()
}

let emittedSignature = ''

const editor = useEditor({
  extensions: [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
      },
      underline: {},
      codeBlock: { HTMLAttributes: { class: 'note-prose__code-block' } },
    }),
    MindspaceImage,
    Placeholder.configure({ placeholder: props.placeholder, emptyEditorClass: 'is-editor-empty' }),
  ],
  content: toEditorHtml(props.initialHtml),
  editorProps: {
    attributes: { class: 'note-prose', spellcheck: 'true' },
    handleDrop: (view, event) => {
      const files = Array.from(event.dataTransfer?.files ?? []).filter((file) =>
        file.type.startsWith('image/'),
      )
      if (!files.length) return false
      event.preventDefault()
      const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
      void insertFiles(files, position)
      return true
    },
    handlePaste: (_view, event) => {
      const files = Array.from(event.clipboardData?.items ?? [])
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null)
      if (!files.length) return false
      event.preventDefault()
      void insertFiles(files)
      return true
    },
  },
  onCreate: ({ editor: instance }) => {
    emittedSignature = contentSignature(instance.getHTML())
  },
  onUpdate: ({ editor: instance }) => {
    bump()
    const next = contentSignature(instance.getHTML())
    if (next === emittedSignature) return
    emittedSignature = next
    emit('dirty')
  },
  onSelectionUpdate: bump,
  onTransaction: bump,
})

/* ---------- formatting commands ---------- */

function setParagraph() {
  editor.value?.chain().focus().setParagraph().run()
}
function setHeading(level: 1 | 2 | 3) {
  editor.value?.chain().focus().setHeading({ level }).run()
}
function toggleBold() {
  editor.value?.chain().focus().toggleBold().run()
}
function toggleItalic() {
  editor.value?.chain().focus().toggleItalic().run()
}
function toggleStrike() {
  editor.value?.chain().focus().toggleStrike().run()
}
function toggleUnderline() {
  editor.value?.chain().focus().toggleUnderline().run()
}
function toggleBulletList() {
  editor.value?.chain().focus().toggleBulletList().run()
}
function toggleOrderedList() {
  editor.value?.chain().focus().toggleOrderedList().run()
}
function toggleBlockquote() {
  editor.value?.chain().focus().toggleBlockquote().run()
}
function toggleCodeBlock() {
  editor.value?.chain().focus().toggleCodeBlock().run()
}
function toggleCode() {
  editor.value?.chain().focus().toggleCode().run()
}
function undo() {
  editor.value?.chain().focus().undo().run()
}
function redo() {
  editor.value?.chain().focus().redo().run()
}

/* ---------- links ---------- */

function openLinkPanel() {
  const instance = editor.value
  linkDraft.value = (instance?.getAttributes('link').href as string | undefined) ?? ''
  linkOpen.value = true
}
function closeLinkPanel() {
  linkOpen.value = false
  linkDraft.value = ''
}
function applyLink() {
  const raw = linkDraft.value.trim()
  if (!raw) {
    editor.value?.chain().focus().unsetLink().run()
    closeLinkPanel()
    return
  }
  const href = /^(https?:\/\/|mailto:)/i.test(raw) ? raw : `https://${raw}`
  editor.value?.chain().focus().extendMarkRange('link').setLink({ href }).run()
  closeLinkPanel()
}
function removeLink() {
  editor.value?.chain().focus().unsetLink().run()
  closeLinkPanel()
}

/* ---------- images ---------- */

function pickImage() {
  fileInput.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length) void insertFiles(files)
}

async function insertFiles(files: File[], position?: number) {
  const instance = editor.value
  if (!instance || !files.length) return
  inserting.value = true
  try {
    for (const file of files) {
      const problem = validateImageFile(file)
      if (problem) {
        emit('image-error', `${file.name}：${problem}`)
        continue
      }
      try {
        const prepared = await prepareImage(file)
        const stored = await saveImage(prepared)
        const node = {
          type: 'image',
          attrs: { src: imageSrc(stored.id), imageId: stored.id, alt: file.name },
        }
        // Always insert at an explicit position. `insertContent()` relies on
        // the current selection, which after a previous image insert may be a
        // NodeSelection — that makes the insert a no-op / replacement.
        const target = typeof position === 'number'
          ? position
          : instance.state.doc.content.size
        instance.chain().focus().insertContentAt(target, node).run()
        if (typeof position === 'number') position += 1
      } catch (error) {
        const message = error instanceof Error ? error.message : '图片保存失败'
        emit('image-error', `${file.name}：${message}`)
      }
    }
  } catch (error) {
    // The loop above is best-effort per file; guard the whole async call so a
    // fire-and-forget `void insertFiles()` can never reject unhandled.
    const message = error instanceof Error ? error.message : '图片插入失败'
    emit('image-error', message)
  } finally {
    inserting.value = false
    bump()
  }
}

/* ---------- exposed API ---------- */

function getHtml(): string {
  const instance = editor.value
  if (!instance) return props.initialHtml
  const html = normalizeSavedHtml(instance.getHTML())
  return isRichContentEmpty(html) ? '' : html
}
function getPlainText(): string {
  return htmlToPlainText(getHtml())
}
function isEmpty(): boolean {
  return isRichContentEmpty(getHtml())
}
function focus() {
  editor.value?.commands.focus()
}

defineExpose({ getHtml, getPlainText, isEmpty, focus })

const shortcut = computed(() => (navigator.platform.toLowerCase().includes('mac') ? '⌘' : 'Ctrl'))
onBeforeUnmount(() => closeLinkPanel())
</script>

<template>
  <div class="rte">
    <div class="rte__toolbar" role="toolbar" aria-label="笔记格式工具栏">
      <div class="rte__group">
        <button
          class="rte__btn rte__btn--wide"
          :class="{ 'is-active': !active('heading') }"
          type="button"
          title="正文"
          @click="setParagraph"
        >正文</button>
        <button
          v-for="level in ([1, 2, 3] as const)"
          :key="level"
          class="rte__btn"
          :class="{ 'is-active': active('heading', { level }) }"
          type="button"
          :title="`${level} 级标题（${shortcut}+Alt+${level}）`"
          @click="setHeading(level)"
        >H{{ level }}</button>
      </div>

      <span class="rte__sep" aria-hidden="true"></span>

      <div class="rte__group">
        <button
          class="rte__btn rte__text rte__text--bold"
          :class="{ 'is-active': active('bold') }"
          type="button"
          :title="`加粗（${shortcut}+B）`"
          @click="toggleBold"
        >B</button>
        <button
          class="rte__btn rte__text rte__text--italic"
          :class="{ 'is-active': active('italic') }"
          type="button"
          :title="`斜体（${shortcut}+I）`"
          @click="toggleItalic"
        >I</button>
        <button
          class="rte__btn rte__text rte__text--strike"
          :class="{ 'is-active': active('strike') }"
          type="button"
          :title="`删除线（${shortcut}+Shift+X）`"
          @click="toggleStrike"
        >S</button>
        <button
          class="rte__btn rte__text rte__text--underline"
          :class="{ 'is-active': active('underline') }"
          type="button"
          :title="`下划线（${shortcut}+U）`"
          @click="toggleUnderline"
        >U</button>
      </div>

      <span class="rte__sep" aria-hidden="true"></span>

      <div class="rte__group">
        <button class="rte__btn" :class="{ 'is-active': active('bulletList') }" type="button" title="无序列表" @click="toggleBulletList">
          <AppIcon name="list-bullet" :size="17" />
        </button>
        <button class="rte__btn" :class="{ 'is-active': active('orderedList') }" type="button" title="有序列表" @click="toggleOrderedList">
          <AppIcon name="list-ordered" :size="17" />
        </button>
        <button class="rte__btn" :class="{ 'is-active': active('blockquote') }" type="button" title="引用" @click="toggleBlockquote">
          <AppIcon name="quote" :size="17" />
        </button>
        <button class="rte__btn" :class="{ 'is-active': active('codeBlock') }" type="button" title="代码块" @click="toggleCodeBlock">
          <AppIcon name="code-block" :size="17" />
        </button>
        <button class="rte__btn" :class="{ 'is-active': active('code') }" type="button" title="行内代码" @click="toggleCode">
          <AppIcon name="code-inline" :size="17" />
        </button>
      </div>

      <span class="rte__sep" aria-hidden="true"></span>

      <div class="rte__group">
        <button class="rte__btn" :class="{ 'is-active': active('link') || linkOpen }" type="button" title="插入链接" @click="openLinkPanel">
          <AppIcon name="link" :size="17" />
        </button>
        <button class="rte__btn rte__btn--image" type="button" title="插入本地图片" @click="pickImage">
          <AppIcon name="image" :size="17" />
        </button>
      </div>

      <span class="rte__sep" aria-hidden="true"></span>

      <div class="rte__group">
        <button class="rte__btn" type="button" :disabled="!canCommand('undo')" :title="`撤销（${shortcut}+Z）`" @click="undo">
          <AppIcon name="undo" :size="17" />
        </button>
        <button class="rte__btn" type="button" :disabled="!canCommand('redo')" :title="`重做（${shortcut}+Shift+Z）`" @click="redo">
          <AppIcon name="redo" :size="17" />
        </button>
      </div>
    </div>

    <div v-if="linkOpen" class="rte__link">
      <label class="sr-only" for="rte-link-url">链接地址</label>
      <input
        id="rte-link-url"
        v-model="linkDraft"
        class="field rte__link-input"
        type="text"
        placeholder="https://example.com"
        @keydown.enter.prevent="applyLink"
        @keydown.esc.prevent="closeLinkPanel"
      />
      <button class="btn btn--primary btn--sm" type="button" @click="applyLink">应用链接</button>
      <button class="btn btn--quiet btn--sm" type="button" @click="removeLink">移除</button>
      <button class="btn btn--quiet btn--sm" type="button" @click="closeLinkPanel">取消</button>
    </div>

    <div class="rte__surface">
      <EditorContent :editor="editor" class="rte__content" />
    </div>

    <div class="rte__foot">
      <span v-if="inserting" class="rte__busy">正在处理图片…</span>
      <span v-else>支持拖拽图片、复制粘贴图片；选中图片按 Delete 也可删除</span>
      <span class="rte__foot-hint">{{ shortcut }}+S 保存</span>
    </div>

    <input
      ref="fileInput"
      class="sr-only"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      multiple
      tabindex="-1"
      @change="onFileChange"
    />
  </div>
</template>

<style scoped>
.rte {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.rte__toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--line);
  background: var(--surface-alt);
  border-radius: var(--r-lg) var(--r-lg) 0 0;
}
.rte__group {
  display: flex;
  align-items: center;
  gap: 3px;
}
.rte__sep {
  width: 1px;
  height: 20px;
  margin: 0 5px;
  background: var(--line-strong);
  flex-shrink: 0;
}
.rte__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 32px;
  padding: 0 6px;
  border-radius: 8px;
  color: var(--ink-2);
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1;
  transition: background 0.16s var(--ease), color 0.16s var(--ease);
}
.rte__btn:hover:not(:disabled) {
  background: var(--brand-soft);
  color: var(--brand-deep);
}
.rte__btn.is-active {
  background: var(--brand);
  color: #fff;
}
.rte__btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.rte__btn--wide {
  padding: 0 9px;
}
.rte__btn--image {
  color: var(--brand-deep);
  background: var(--brand-soft);
}
.rte__text {
  font-size: 15px;
  font-family: Georgia, 'Times New Roman', serif;
}
.rte__text--bold {
  font-weight: 900;
}
.rte__text--italic {
  font-style: italic;
}
.rte__text--strike {
  text-decoration: line-through;
}
.rte__text--underline {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.rte__link {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}
.rte__link-input {
  flex: 1 1 220px;
  min-width: 0;
  height: 34px;
}
.rte__surface {
  background: var(--surface);
  border-radius: 0 0 var(--r-lg) var(--r-lg);
}
.rte__content {
  display: block;
}
.rte__content :deep(.ProseMirror) {
  min-height: 520px;
  padding: 28px 34px 46px;
  outline: none;
}
.rte__content :deep(.ProseMirror-selectednode) {
  outline: 2px solid var(--brand);
}
.rte__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 4px 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-4);
}
.rte__busy {
  color: var(--brand-deep);
}
.rte__foot-hint {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 720px) {
  .rte__toolbar {
    gap: 3px;
    padding: 8px;
  }
  .rte__sep {
    margin: 0 2px;
  }
  .rte__content :deep(.ProseMirror) {
    min-height: 400px;
    padding: 20px 18px 34px;
  }
}
</style>
