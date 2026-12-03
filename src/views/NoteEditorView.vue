<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import RichTextEditor from '@/components/notes/editor/RichTextEditor.vue'
import EditorLeaveDialog from '@/components/notes/editor/EditorLeaveDialog.vue'
import {
  NOTE_DRAFT_DEBOUNCE_MS,
  NOTE_TAG_MAX_LENGTH,
  NOTE_TAGS_MAX,
  NOTE_TITLE_MAX,
  UNCATEGORIZED_LABEL,
} from '@/config/notes'
import { isValidNoteTitle, normalizeTags } from '@/utils/noteModel'
import { noteToEditorHtml, sanitizeRichHtml } from '@/utils/noteRichText'
import { useUiStore } from '@/stores/ui'
import { useWorkspaceStore } from '@/stores/workspace'
import type { NoteInput } from '@/types'

/** Full-page note editor. Replaces the old modal form while keeping every
 *  phase-4 property (category / tags / project / favorite / pinned) intact.
 *  Content is Tiptap HTML; images live in IndexedDB via resource ids. */
const route = useRoute()
const router = useRouter()
const workspace = useWorkspaceStore()
const ui = useUiStore()

const isEdit = computed(() => route.name === 'note-edit')
const noteId = computed(() => (isEdit.value ? String(route.params.id ?? '') : null))
const existingNote = computed(() => (noteId.value ? workspace.getNoteById(noteId.value) : undefined))
const missing = computed(() => isEdit.value && !existingNote.value)

interface EditorState {
  title: string
  html: string
  categoryId: string
  projectId: string
  tags: string[]
  isFavorite: boolean
  isPinned: boolean
}
interface Draft extends EditorState {
  savedAt: number
}

function baseState(): EditorState {
  const note = existingNote.value
  if (!note) {
    return {
      title: '',
      html: '',
      categoryId: '',
      projectId: '',
      tags: [],
      isFavorite: false,
      isPinned: false,
    }
  }
  return {
    title: note.title,
    html: noteToEditorHtml(note.content, note.contentFormat),
    categoryId: note.categoryId ?? '',
    projectId: note.projectId ?? '',
    tags: [...note.tags],
    isFavorite: note.isFavorite,
    isPinned: note.isPinned,
  }
}

function cleanDraft(raw: Partial<Draft>): EditorState {
  return {
    title: typeof raw.title === 'string' ? raw.title.slice(0, NOTE_TITLE_MAX) : '',
    html: sanitizeRichHtml(typeof raw.html === 'string' ? raw.html : ''),
    categoryId: typeof raw.categoryId === 'string' ? raw.categoryId : '',
    projectId: typeof raw.projectId === 'string' ? raw.projectId : '',
    tags: normalizeTags(raw.tags),
    isFavorite: raw.isFavorite === true,
    isPinned: raw.isPinned === true,
  }
}

const draftKey = computed(() => `mindspace.noteDraft.${noteId.value ?? 'new'}`)

function readDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(draftKey.value)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Draft>
    if (!parsed || typeof parsed !== 'object') return null
    const savedAt = Number(parsed.savedAt) || 0
    // A draft older than the persisted note is stale — don't resurrect it.
    if (isEdit.value && existingNote.value) {
      const noteTime = new Date(existingNote.value.updatedAt).getTime()
      if (Number.isFinite(noteTime) && noteTime > savedAt) {
        sessionStorage.removeItem(draftKey.value)
        return null
      }
    }
    return { ...cleanDraft(parsed), savedAt }
  } catch {
    return null
  }
}

const editorRef = ref<InstanceType<typeof RichTextEditor> | null>(null)
const draft = readDraft()
const state = reactive<EditorState>(draft ?? baseState())
const initialHtml = ref(state.html)
const editorKey = ref(0)
const restoredDraft = ref(draft !== null)
const dirty = ref(draft !== null)
const saving = ref(false)
const error = ref('')
const tagDraft = ref('')
const tagError = ref('')
const draftSavedAt = ref<number | null>(draft?.savedAt ?? null)
const titleInput = ref<HTMLInputElement | null>(null)

const saveStatus = computed(() => {
  if (saving.value) return '正在保存…'
  if (dirty.value) return draftSavedAt.value ? '草稿已自动保存' : '有未保存的更改'
  return '已保存'
})
const saveTone = computed(() => {
  if (saving.value) return 'busy'
  if (!dirty.value) return 'saved'
  return draftSavedAt.value ? 'draft' : 'unsaved'
})

/* ---------- draft (session-only, debounced) ---------- */

let draftTimer: number | null = null

function writeDraft() {
  if (!dirty.value) return
  const html = editorRef.value?.getHtml() ?? state.html
  state.html = html
  const payload: Draft = { ...state, tags: [...state.tags], html, savedAt: Date.now() }
  try {
    sessionStorage.setItem(draftKey.value, JSON.stringify(payload))
    draftSavedAt.value = payload.savedAt
  } catch {
    // sessionStorage may be unavailable; explicit save still works.
  }
}

function clearDraft() {
  if (draftTimer !== null) {
    window.clearTimeout(draftTimer)
    draftTimer = null
  }
  try {
    sessionStorage.removeItem(draftKey.value)
  } catch {
    // ignore
  }
  draftSavedAt.value = null
}

function scheduleDraft() {
  if (draftTimer !== null) window.clearTimeout(draftTimer)
  draftTimer = window.setTimeout(() => {
    draftTimer = null
    writeDraft()
  }, NOTE_DRAFT_DEBOUNCE_MS)
}

function markChanged() {
  dirty.value = true
  error.value = ''
  scheduleDraft()
}

function discardDraft() {
  clearDraft()
  const original = baseState()
  Object.assign(state, original)
  initialHtml.value = original.html
  editorKey.value += 1
  dirty.value = false
  restoredDraft.value = false
  tagDraft.value = ''
  tagError.value = ''
  error.value = ''
  workspace.cleanupNoteImages()
  ui.notify('已恢复为上次保存的内容')
}

/* ---------- tags ---------- */

function addTag() {
  const value = tagDraft.value.trim().replace(/[,，]+$/, '').slice(0, NOTE_TAG_MAX_LENGTH)
  tagError.value = ''
  if (!value) {
    tagDraft.value = ''
    return
  }
  if (state.tags.length >= NOTE_TAGS_MAX) {
    tagError.value = `最多添加 ${NOTE_TAGS_MAX} 个标签`
    return
  }
  if (!state.tags.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())) {
    state.tags.push(value)
    markChanged()
  }
  tagDraft.value = ''
}
function onTagKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',' || event.key === '，') {
    event.preventDefault()
    addTag()
  } else if (event.key === 'Backspace' && !tagDraft.value && state.tags.length) {
    state.tags.pop()
    markChanged()
  }
}
function removeTag(index: number) {
  state.tags.splice(index, 1)
  tagError.value = ''
  markChanged()
}
function toggleFavorite() {
  state.isFavorite = !state.isFavorite
  markChanged()
}
function togglePin() {
  state.isPinned = !state.isPinned
  markChanged()
}

/* ---------- save / cancel ---------- */

function buildInput(): NoteInput | null {
  const title = state.title.trim()
  if (!isValidNoteTitle(title)) {
    error.value = title ? `笔记标题不能超过 ${NOTE_TITLE_MAX} 个字符` : '请填写笔记标题'
    titleInput.value?.focus()
    return null
  }
  const html = editorRef.value?.getHtml() ?? state.html
  state.html = html
  return {
    title,
    content: html,
    contentFormat: 'rich',
    categoryId: state.categoryId || null,
    projectId: state.projectId || null,
    tags: [...state.tags],
    isFavorite: state.isFavorite,
    isPinned: state.isPinned,
  }
}

/** `navigate` is false when the leave guard is saving before navigating away. */
function save(navigate = true): boolean {
  // Synchronous guard: Vue only updates :disabled after the next render, so a
  // double click in one tick could otherwise create two notes.
  if (saving.value) return false
  const input = buildInput()
  if (!input) return false
  saving.value = true
  let ok = false
  if (isEdit.value && noteId.value) {
    ok = workspace.updateNote(noteId.value, input)
  } else {
    ok = workspace.addNote(input) !== null
  }
  if (!ok) {
    saving.value = false
    ui.notify('保存失败，笔记可能已被删除', 'error')
    return false
  }
  // Intentionally keep saving=true: the route change unmounts this view, and
  // the button must not become clickable again during the transition.
  clearDraft()
  dirty.value = false
  ui.notify(isEdit.value ? '笔记已更新' : '笔记已创建')
  if (navigate) void router.push('/notes')
  return true
}

function goBack() {
  void router.push('/notes')
}

function onImageError(message: string) {
  ui.notify(message, 'error')
}

/* ---------- unsaved-changes guard ---------- */

type LeaveDecision = 'save' | 'discard' | 'cancel'
const leaveOpen = ref(false)
let pendingDecision: ((decision: LeaveDecision) => void) | null = null

function askLeave(): Promise<LeaveDecision> {
  leaveOpen.value = true
  return new Promise((resolve) => {
    pendingDecision = resolve
  })
}
function decide(decision: LeaveDecision) {
  leaveOpen.value = false
  const resolve = pendingDecision
  pendingDecision = null
  resolve?.(decision)
}

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true
  const decision = await askLeave()
  if (decision === 'cancel') return false
  if (decision === 'save') return save(false)
  clearDraft()
  dirty.value = false
  workspace.cleanupNoteImages()
  return true
})

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  writeDraft()
  event.preventDefault()
  event.returnValue = ''
}
function onKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 's') {
    event.preventDefault()
    save(true)
  }
}
onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onKeydown)
  if (!isEdit.value) titleInput.value?.focus()
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onKeydown)
  if (draftTimer !== null) window.clearTimeout(draftTimer)
})
</script>

<template>
  <div v-if="missing" class="editor-missing card">
    <span class="icon-tile icon-tile--coral"><AppIcon name="alert" :size="22" /></span>
    <h1>笔记不存在</h1>
    <p>这篇笔记可能已被删除，无法继续编辑。</p>
    <RouterLink to="/notes" class="btn btn--primary">
      <AppIcon name="chevron-left" :size="15" />返回笔记列表
    </RouterLink>
  </div>

  <div v-else class="editor-page">
    <!-- 1. Sticky action bar -->
    <header class="editor-bar card">
      <div class="editor-bar__left">
        <button class="editor-bar__back" type="button" @click="goBack">
          <AppIcon name="chevron-left" :size="16" />返回笔记列表
        </button>
        <span class="editor-bar__divider" aria-hidden="true"></span>
        <div class="editor-bar__identity">
          <div class="eyebrow">{{ isEdit ? 'EDIT / NOTE' : 'NEW / NOTE' }}</div>
          <div class="editor-bar__title">
            <strong>{{ isEdit ? '编辑笔记' : '新建笔记' }}</strong>
            <span v-if="isEdit && existingNote">· {{ existingNote.title }}</span>
          </div>
        </div>
      </div>
      <div class="editor-bar__right">
        <span class="save-state" :class="`save-state--${saveTone}`">
          <span class="save-state__dot"></span>{{ saveStatus }}
        </span>
        <button class="btn btn--quiet" type="button" @click="goBack">取消</button>
        <button class="btn btn--primary" type="button" :disabled="saving" @click="save(true)">
          <AppIcon name="check" :size="15" />保存笔记
        </button>
      </div>
    </header>

    <div v-if="restoredDraft" class="draft-banner">
      <AppIcon name="alert" :size="16" />
      <span>已恢复上次未保存的编辑内容，确认后可以继续编辑或保存。</span>
      <button type="button" @click="discardDraft">丢弃草稿，恢复原文</button>
    </div>

    <div class="editor-grid">
      <div class="editor-grid__main">
        <!-- 2. Title + 3. Rich body -->
        <section class="editor-main card" aria-label="笔记编辑区">
          <div class="editor-title-wrap">
            <div class="eyebrow">TITLE</div>
            <label class="sr-only" for="editor-title">笔记标题</label>
            <input
              id="editor-title"
              ref="titleInput"
              v-model="state.title"
              class="editor-title"
              :class="{ 'is-invalid': !!error }"
              type="text"
              :maxlength="NOTE_TITLE_MAX"
              placeholder="给这篇笔记起个标题…"
              :aria-invalid="!!error"
              @input="markChanged"
            />
            <span v-if="error" class="field-error">{{ error }}</span>
          </div>

          <RichTextEditor
            :key="editorKey"
            ref="editorRef"
            :initial-html="initialHtml"
            @dirty="markChanged"
            @image-error="onImageError"
          />
        </section>
      </div>

      <!-- 4. Properties -->
      <aside class="editor-props card" aria-label="笔记属性">
        <header class="editor-props__head">
          <div class="eyebrow">PROPERTIES</div>
          <h2>笔记属性</h2>
          <p>分类、标签与关联项目会同步到列表和首页。</p>
        </header>

        <div class="editor-props__body">
          <div class="prop-field">
            <label class="field-label" for="editor-category">所属分类</label>
            <select id="editor-category" v-model="state.categoryId" class="field" @change="markChanged">
              <option value="">{{ UNCATEGORIZED_LABEL }}</option>
              <option v-for="category in workspace.noteCategories" :key="category.id" :value="category.id">
                {{ category.name }}
              </option>
            </select>
          </div>

          <div class="prop-field">
            <label class="field-label" for="editor-project">关联项目 <span class="optional">选填</span></label>
            <select id="editor-project" v-model="state.projectId" class="field" @change="markChanged">
              <option value="">不关联项目</option>
              <option v-for="project in workspace.projects" :key="project.id" :value="project.id">
                {{ project.name }}
              </option>
            </select>
          </div>

          <div class="prop-field">
            <label class="field-label" for="editor-tag-input">标签 <span class="optional">回车或逗号添加</span></label>
            <div class="tag-editor">
              <span v-for="(tag, index) in state.tags" :key="tag" class="tag-chip">
                {{ tag }}
                <button type="button" :aria-label="`移除标签「${tag}」`" @click="removeTag(index)">
                  <AppIcon name="close" :size="11" />
                </button>
              </span>
              <input
                id="editor-tag-input"
                v-model="tagDraft"
                class="tag-editor__input"
                type="text"
                :maxlength="NOTE_TAG_MAX_LENGTH"
                :placeholder="state.tags.length ? '继续添加…' : '输入标签后按回车'"
                :disabled="state.tags.length >= NOTE_TAGS_MAX"
                autocomplete="off"
                @keydown="onTagKeydown"
                @blur="addTag"
              />
            </div>
            <span v-if="tagError" class="field-error">{{ tagError }}</span>
            <span v-else class="tag-hint">已添加 {{ state.tags.length }} / {{ NOTE_TAGS_MAX }} 个标签</span>
          </div>

          <div class="prop-switches">
            <button
              type="button"
              class="switch-item"
              :class="{ 'is-on': state.isFavorite }"
              :aria-pressed="state.isFavorite"
              @click="toggleFavorite()"
            >
              <span class="switch-item__icon"><AppIcon name="star" :size="15" /></span>
              <span class="switch-item__text">收藏</span>
              <span class="switch"><span class="switch__knob"></span></span>
            </button>
            <button
              type="button"
              class="switch-item"
              :class="{ 'is-on': state.isPinned }"
              :aria-pressed="state.isPinned"
              @click="togglePin()"
            >
              <span class="switch-item__icon"><AppIcon name="pin" :size="15" /></span>
              <span class="switch-item__text">置顶</span>
              <span class="switch"><span class="switch__knob"></span></span>
            </button>
          </div>

          <div class="props-hint">
            <AppIcon name="image" :size="15" />
            <span>图片保存在本机浏览器的 IndexedDB，正文只记录资源标识；刷新页面后仍可正常显示。</span>
          </div>
        </div>
      </aside>
    </div>

    <EditorLeaveDialog
      :open="leaveOpen"
      :title="state.title"
      @save="decide('save')"
      @discard="decide('discard')"
      @cancel="decide('cancel')"
    />
  </div>
</template>

<style scoped>
.editor-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.editor-bar {
  position: sticky;
  top: calc(var(--topbar-h) + 8px);
  z-index: 15;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding: 14px 20px;
  border-radius: var(--r-lg);
}
.editor-bar__left,
.editor-bar__right {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.editor-bar__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  white-space: nowrap;
}
.editor-bar__back:hover {
  color: var(--brand);
}
.editor-bar__divider {
  width: 1px;
  height: 30px;
  background: var(--line);
  flex-shrink: 0;
}
.editor-bar__identity {
  min-width: 0;
}
.editor-bar__title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: 4px;
  min-width: 0;
}
.editor-bar__title strong {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: -0.01em;
  white-space: nowrap;
}
.editor-bar__title span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
}
.save-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--line-soft);
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  white-space: nowrap;
}
.save-state__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ink-4);
}
.save-state--saved {
  color: var(--mint-deep);
  background: var(--mint-soft);
}
.save-state--saved .save-state__dot {
  background: var(--mint);
}
.save-state--draft {
  color: var(--brand-deep);
  background: var(--brand-soft);
}
.save-state--draft .save-state__dot {
  background: var(--brand);
}
.save-state--unsaved,
.save-state--busy {
  color: var(--amber-deep);
  background: var(--amber-soft);
}
.save-state--unsaved .save-state__dot,
.save-state--busy .save-state__dot {
  background: var(--amber);
}

.draft-banner {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  padding: 11px 16px;
  border-radius: var(--r-md);
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: 12px;
  font-weight: 600;
}
.draft-banner > span {
  flex: 1;
  min-width: 180px;
}
.draft-banner button {
  font-size: 11.5px;
  font-weight: 800;
  text-decoration: underline;
  white-space: nowrap;
}

.editor-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 18px;
  align-items: start;
}
.editor-grid__main {
  min-width: 0;
}
.editor-main {
  overflow: hidden;
}
.editor-title-wrap {
  padding: 26px 34px 20px;
  border-bottom: 1px solid var(--line);
}
.editor-title {
  display: block;
  width: 100%;
  margin-top: 10px;
  border: 0;
  border-bottom: 1px solid transparent;
  border-radius: 0;
  outline: none;
  background: transparent;
  font-size: clamp(24px, 2.6vw, 32px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.35;
  color: var(--ink);
  transition: border-color 0.2s var(--ease);
}
.editor-title::placeholder {
  color: var(--ink-4);
}
.editor-title:focus {
  border-bottom-color: var(--brand-tint);
}
.editor-title.is-invalid {
  border-bottom-color: var(--coral);
}

.editor-props {
  overflow: hidden;
}
.editor-props__head {
  padding: 22px 20px 18px;
  border-bottom: 1px solid var(--line);
  background: var(--surface-alt);
}
.editor-props__head h2 {
  margin-top: 8px;
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.015em;
}
.editor-props__head p {
  margin-top: 6px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--ink-3);
}
.editor-props__body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 20px;
}
.prop-field {
  min-width: 0;
}
.optional,
.tag-hint {
  font-size: 10px;
  font-weight: 600;
  color: var(--ink-4);
}
.optional {
  margin-left: 5px;
}
.tag-hint {
  display: block;
  margin-top: 6px;
}
.tag-editor {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 44px;
  padding: 7px 10px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  transition: border-color 0.2s var(--ease), background 0.2s var(--ease);
}
.tag-editor:focus-within {
  border-color: var(--brand);
  background: var(--surface);
  box-shadow: 0 0 0 3px rgba(59, 108, 246, 0.1);
}
.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 6px 0 9px;
  border-radius: 6px;
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: 11.5px;
  font-weight: 700;
}
.tag-chip button {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  color: var(--brand);
}
.tag-chip button:hover {
  background: var(--brand-tint);
}
.tag-editor__input {
  flex: 1;
  min-width: 100px;
  height: 26px;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 12.5px;
  color: var(--ink);
}
.tag-editor__input::placeholder {
  color: var(--ink-4);
}
.prop-switches {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.switch-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  color: var(--ink-2);
  transition: background 0.2s var(--ease), border-color 0.2s var(--ease);
}
.switch-item.is-on {
  background: var(--brand-soft);
  border-color: var(--brand-tint);
  color: var(--brand-deep);
}
.switch-item__icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-3);
}
.switch-item.is-on .switch-item__icon {
  color: var(--brand);
}
.switch-item.is-on .switch-item__icon svg {
  fill: currentColor;
}
.switch-item__text {
  flex: 1;
  text-align: left;
  font-size: 12.5px;
  font-weight: 700;
}
.switch {
  position: relative;
  width: 30px;
  height: 18px;
  border-radius: 999px;
  background: var(--line-strong);
  flex-shrink: 0;
  transition: background 0.2s var(--ease);
}
.switch__knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s var(--ease-pop);
}
.switch-item.is-on .switch {
  background: var(--brand);
}
.switch-item.is-on .switch__knob {
  transform: translateX(12px);
}
.props-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 11px 12px;
  border-radius: var(--r-sm);
  background: var(--surface-alt);
  color: var(--ink-3);
  font-size: 11px;
  line-height: 1.7;
}
.props-hint svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--brand);
}

.editor-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 620px;
  margin: 40px auto;
  padding: 48px 28px;
  text-align: center;
}
.editor-missing .icon-tile {
  width: 52px;
  height: 52px;
  border-radius: 17px;
  margin-bottom: 4px;
}
.editor-missing h1 {
  font-size: 22px;
  font-weight: 800;
}
.editor-missing p {
  font-size: 13px;
  color: var(--ink-3);
}
.editor-missing .btn {
  margin-top: 14px;
}

@media (max-width: 1100px) {
  .editor-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .editor-props__body {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  .prop-switches,
  .props-hint {
    grid-column: 1 / -1;
  }
  .prop-switches {
    flex-direction: row;
  }
  .prop-switches .switch-item {
    flex: 1;
  }
}
@media (max-width: 720px) {
  .editor-page {
    gap: 14px;
  }
  .editor-bar {
    position: static;
    padding: 12px 14px;
    gap: 10px;
  }
  .editor-bar__left,
  .editor-bar__right {
    width: 100%;
    justify-content: space-between;
  }
  .editor-bar__divider {
    display: none;
  }
  .editor-bar__title span {
    display: none;
  }
  .editor-title-wrap {
    padding: 20px 18px 16px;
  }
  .editor-props__body {
    grid-template-columns: minmax(0, 1fr);
  }
  .prop-switches {
    flex-direction: column;
  }
}
</style>
