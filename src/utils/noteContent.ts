/** A tiny, dependency-free Markdown subset for the note reader.
 *
 *  The requirement explicitly says: reuse an existing renderer if there is one,
 *  otherwise do NOT pull in a heavy Markdown library — just make reading good.
 *  There is no Markdown dependency in this project, so this module parses a
 *  small, safe subset into *structured blocks*. The Vue reader renders them
 *  with plain interpolation (never v-html), so user content can never inject
 *  HTML. Unsupported syntax simply shows as readable plain text. */

export interface InlineSpan {
  text: string
  bold?: boolean
  code?: boolean
}

export type ContentBlock =
  | { type: 'heading'; level: 1 | 2 | 3; spans: InlineSpan[] }
  | { type: 'paragraph'; spans: InlineSpan[] }
  | { type: 'list-item'; spans: InlineSpan[] }
  | { type: 'quote'; spans: InlineSpan[] }
  | { type: 'code'; text: string }
  | { type: 'divider' }

const INLINE_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`)/g

/** Splits a single line into bold / inline-code / plain spans. */
export function parseInline(line: string): InlineSpan[] {
  const parts = line.split(INLINE_PATTERN).filter((part) => part.length > 0)
  const spans: InlineSpan[] = []
  for (const part of parts) {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      spans.push({ text: part.slice(2, -2), bold: true })
    } else if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      spans.push({ text: part.slice(1, -1), code: true })
    } else {
      spans.push({ text: part })
    }
  }
  return spans.length ? spans : [{ text: '' }]
}

function joinLines(lines: string[]): InlineSpan[] {
  const result: InlineSpan[] = []
  lines.forEach((line, index) => {
    if (index > 0) result.push({ text: '\n' })
    result.push(...parseInline(line))
  })
  return result
}

/** Parses the whole body. Consecutive plain lines become one paragraph with
 *  preserved line breaks; a blank line separates paragraphs. */
export function parseNoteContent(content: string): ContentBlock[] {
  const lines = (content ?? '').replace(/\r\n?/g, '\n').split('\n')
  const blocks: ContentBlock[] = []
  let paragraph: string[] = []

  const flush = () => {
    if (!paragraph.length) return
    blocks.push({ type: 'paragraph', spans: joinLines(paragraph) })
    paragraph = []
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]

    // Fenced code block — collect verbatim until the closing fence.
    if (/^\s*```/.test(line)) {
      flush()
      const code: string[] = []
      i += 1
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        code.push(lines[i])
        i += 1
      }
      blocks.push({ type: 'code', text: code.join('\n') })
      continue
    }

    if (line.trim() === '') {
      flush()
      continue
    }

    const heading = /^\s{0,3}(#{1,3})\s+(.*)$/.exec(line)
    if (heading) {
      flush()
      const level = Math.min(3, heading[1].length) as 1 | 2 | 3
      blocks.push({ type: 'heading', level, spans: parseInline(heading[2]) })
      continue
    }

    if (/^\s{0,3}(---+|\*\*\*+)\s*$/.test(line)) {
      flush()
      blocks.push({ type: 'divider' })
      continue
    }

    const quote = /^\s{0,3}>\s?(.*)$/.exec(line)
    if (quote) {
      flush()
      blocks.push({ type: 'quote', spans: parseInline(quote[1]) })
      continue
    }

    const list = /^\s{0,3}[-*+]\s+(.*)$/.exec(line)
    if (list) {
      flush()
      blocks.push({ type: 'list-item', spans: parseInline(list[1]) })
      continue
    }

    paragraph.push(line)
  }
  flush()
  return blocks
}
