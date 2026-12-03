/** Rich-note content helpers.
 *
 *  A note's `contentFormat` decides how `content` is interpreted:
 *   - 'plain' : phase-4 text with the small Markdown subset (legacy)
 *   - 'rich'  : Tiptap HTML (headings, marks, lists, links, images)
 *
 *  `sanitizeRichHtml` is the single gate before any HTML reaches `v-html` or
 *  the editor: unknown tags are unwrapped and every attribute is whitelisted.
 *  `htmlToPlainText` feeds both the list excerpt and full-text search, so HTML
 *  tags can never leak into those surfaces. */

import { parseNoteContent, type InlineSpan } from './noteContent'
import type { NoteContentFormat } from '@/types'

export const NOTE_IMAGE_SCHEME = 'mindspace:image/'
const IMAGE_ID_PATTERN = /^[A-Za-z0-9_-]+$/

export function imageSrc(id: string): string {
  return `${NOTE_IMAGE_SCHEME}${id}`
}

export function imageIdFromSrc(src: string | null | undefined): string | null {
  if (!src || !src.startsWith(NOTE_IMAGE_SCHEME)) return null
  const id = src.slice(NOTE_IMAGE_SCHEME.length)
  return IMAGE_ID_PATTERN.test(id) ? id : null
}

export function normalizeContentFormat(value: unknown, content: string): NoteContentFormat {
  if (value === 'rich' || value === 'plain') return value
  // Legacy records without the flag: infer from the payload shape so a rich
  // note written by an earlier build is still rendered as HTML, not as markup.
  return /^\s*<(p|h[1-6]|ul|ol|blockquote|pre|div|img|hr|br)[\s>]/i.test(content)
    ? 'rich'
    : 'plain'
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function spansToHtml(spans: InlineSpan[]): string {
  return spans
    .map((span) => {
      const text = escapeHtml(span.text).replace(/\n/g, '<br>')
      if (span.bold) return `<strong>${text}</strong>`
      if (span.code) return `<code>${text}</code>`
      return text
    })
    .join('')
}

/** Converts a legacy plain note into editable HTML without losing content.
 *  Headings / lists / quotes / code blocks are mapped to real nodes; anything
 *  unrecognised stays as readable paragraph text. */
export function plainToRichHtml(content: string): string {
  if (!content || !content.trim()) return ''
  const blocks = parseNoteContent(content)
  const parts: string[] = []
  let list: string[] = []
  const flushList = () => {
    if (!list.length) return
    parts.push(`<ul>${list.map((item) => `<li>${item}</li>`).join('')}</ul>`)
    list = []
  }
  for (const block of blocks) {
    if (block.type === 'list-item') {
      list.push(`<p>${spansToHtml(block.spans)}</p>`)
      continue
    }
    flushList()
    switch (block.type) {
      case 'heading':
        parts.push(`<h${block.level}>${spansToHtml(block.spans)}</h${block.level}>`)
        break
      case 'paragraph':
        parts.push(`<p>${spansToHtml(block.spans)}</p>`)
        break
      case 'quote':
        parts.push(`<blockquote><p>${spansToHtml(block.spans)}</p></blockquote>`)
        break
      case 'code':
        parts.push(`<pre><code>${escapeHtml(block.text)}</code></pre>`)
        break
      case 'divider':
        parts.push('<hr>')
        break
    }
  }
  flushList()
  return parts.join('')
}

/** Ensures any content loaded into Tiptap or rendered with v-html is safe. */
const ALLOWED_TAGS = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 's', 'u', 'code',
  'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'br', 'hr', 'img',
])
const DROP_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form',
  'input', 'button', 'link', 'meta', 'template', 'video', 'audio', 'source',
])
const VOID_TAGS = new Set(['br', 'hr', 'img'])

function cleanNode(doc: Document, node: Node): Node | null {
  if (node.nodeType === 3) return doc.createTextNode(node.textContent ?? '')
  if (node.nodeType !== 1) return null
  const el = node as Element
  const tag = el.tagName.toLowerCase()
  if (DROP_TAGS.has(tag)) return null
  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment()
    for (const child of Array.from(el.childNodes)) {
      const cleaned = cleanNode(doc, child)
      if (cleaned) fragment.appendChild(cleaned)
    }
    return fragment
  }

  const clean = doc.createElement(tag)
  if (tag === 'a') {
    const href = el.getAttribute('href') ?? ''
    if (/^(https?:\/\/|mailto:|#)/i.test(href)) {
      clean.setAttribute('href', href)
      clean.setAttribute('target', '_blank')
      clean.setAttribute('rel', 'noopener noreferrer')
    }
  } else if (tag === 'img') {
    const id = el.getAttribute('data-image-id') || imageIdFromSrc(el.getAttribute('src'))
    if (id && IMAGE_ID_PATTERN.test(id)) {
      clean.setAttribute('data-image-id', id)
      // The persisted src is ALWAYS the resource id, never a blob / data URL.
      clean.setAttribute('src', imageSrc(id))
    } else {
      const src = el.getAttribute('src') ?? ''
      if (/^https?:\/\//i.test(src)) clean.setAttribute('src', src)
      else return doc.createTextNode('[图片]')
    }
    const alt = el.getAttribute('alt')
    if (alt) clean.setAttribute('alt', alt.slice(0, 200))
  }

  if (!VOID_TAGS.has(tag)) {
    for (const child of Array.from(el.childNodes)) {
      const cleaned = cleanNode(doc, child)
      if (cleaned) clean.appendChild(cleaned)
    }
  }
  return clean
}

export function sanitizeRichHtml(html: string): string {
  if (!html || !html.trim()) return ''
  if (typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(`<div id="ms-root">${html}</div>`, 'text/html')
  const root = doc.getElementById('ms-root')
  if (!root) return ''
  const container = doc.createElement('div')
  for (const child of Array.from(root.childNodes)) {
    const cleaned = cleanNode(doc, child)
    if (cleaned) container.appendChild(cleaned)
  }
  return container.innerHTML
}

/** Normalizes Tiptap output before writing it to localStorage. */
export function normalizeSavedHtml(html: string): string {
  return sanitizeRichHtml(html)
}

/** HTML for `v-html`: the placeholder scheme is removed BEFORE it reaches the
 *  DOM, otherwise the browser fires an `ERR_UNKNOWN_URL_SCHEME` request whose
 *  error can race with the async IndexedDB resolution. */
export function toReaderHtml(html: string): string {
  const safe = sanitizeRichHtml(html)
  if (!safe || typeof DOMParser === 'undefined') return safe
  const doc = new DOMParser().parseFromString(`<div id="ms-root">${safe}</div>`, 'text/html')
  const root = doc.getElementById('ms-root')
  if (!root) return safe
  for (const img of Array.from(root.querySelectorAll('img[data-image-id]'))) {
    img.removeAttribute('src')
  }
  return root.innerHTML
}

/** HTML handed to Tiptap: same idea, so parsing never creates an `<img>` whose
 *  src uses the internal scheme. The custom image node reads `data-image-id`. */
export function toEditorHtml(html: string): string {
  return toReaderHtml(html)
}

const BLOCK_TAGS = new Set([
  'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
  'blockquote', 'pre', 'hr',
])

export function htmlToPlainText(html: string): string {
  if (!html) return ''
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  }
  const doc = new DOMParser().parseFromString(`<div id="ms-root">${html}</div>`, 'text/html')
  const root = doc.getElementById('ms-root')
  if (!root) return ''
  const parts: string[] = []
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      parts.push(node.textContent ?? '')
      return
    }
    if (node.nodeType !== 1) return
    const el = node as Element
    const tag = el.tagName.toLowerCase()
    if (tag === 'img') {
      parts.push(' [图片] ')
      return
    }
    if (tag === 'br') {
      parts.push('\n')
      return
    }
    if (BLOCK_TAGS.has(tag)) parts.push('\n')
    for (const child of Array.from(el.childNodes)) walk(child)
    if (BLOCK_TAGS.has(tag)) parts.push('\n')
  }
  walk(root)
  return parts
    .join('')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Plain text of either content format — used for excerpts and search. */
export function extractPlainText(content: string, format: NoteContentFormat): string {
  if (format === 'rich') return htmlToPlainText(content)
  return (content ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '')
    .replace(/`/g, '')
    .replace(/\*\*/g, '')
    .replace(/<[^>]*>/g, ' ')
    .trim()
}

export function extractImageIds(contents: string[]): Set<string> {
  const ids = new Set<string>()
  const byAttr = /data-image-id="([^"]+)"/g
  const bySrc = /mindspace:image\/([A-Za-z0-9_-]+)/g
  for (const content of contents) {
    if (!content) continue
    for (const pattern of [byAttr, bySrc]) {
      pattern.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = pattern.exec(content)) !== null) {
        if (IMAGE_ID_PATTERN.test(match[1])) ids.add(match[1])
      }
    }
  }
  return ids
}

/** Tiptap represents an untouched editor as `<p></p>`; treat that as empty. */
export function isRichContentEmpty(html: string): boolean {
  if (!html || !html.trim()) return true
  if (typeof DOMParser === 'undefined') return htmlToPlainText(html).length === 0
  const doc = new DOMParser().parseFromString(html, 'text/html')
  if (doc.querySelector('img')) return false
  return (doc.body.textContent ?? '').trim().length === 0
}

/** Initial HTML loaded into the editor for a note of either format. */
export function noteToEditorHtml(content: string, format: NoteContentFormat): string {
  if (format === 'rich') return toEditorHtml(content)
  return plainToRichHtml(content)
}
