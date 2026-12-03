<script setup lang="ts">
import { computed } from 'vue'
import { parseNoteContent, type ContentBlock, type InlineSpan } from '@/utils/noteContent'

/** Renders the dependency-free markup subset. All user text goes through
 *  interpolation — never v-html — so a note can never inject HTML. */
const props = defineProps<{ content: string }>()

interface RenderGroup {
  type: 'block' | 'list'
  block?: ContentBlock
  items?: InlineSpan[][]
}

/** Group consecutive list items into a single <ul> and everything else into
 *  standalone blocks, so the reader keeps a natural document flow. */
const groups = computed<RenderGroup[]>(() => {
  const blocks = parseNoteContent(props.content)
  const result: RenderGroup[] = []
  for (const block of blocks) {
    if (block.type === 'list-item') {
      const last = result[result.length - 1]
      if (last?.type === 'list' && last.items) last.items.push(block.spans)
      else result.push({ type: 'list', items: [block.spans] })
    } else {
      result.push({ type: 'block', block })
    }
  }
  return result
})

const hasContent = computed(() => props.content.trim().length > 0)
</script>

<template>
  <div v-if="hasContent" class="reader">
    <template v-for="(group, index) in groups" :key="index">
      <ul v-if="group.type === 'list'" class="reader__list">
        <li v-for="(spans, li) in group.items" :key="li" class="reader__li">
          <span class="reader__bullet"></span>
          <span class="reader__inline">
            <template v-for="(span, si) in spans" :key="si">
              <strong v-if="span.bold">{{ span.text }}</strong>
              <code v-else-if="span.code" class="reader__code">{{ span.text }}</code>
              <template v-else>{{ span.text }}</template>
            </template>
          </span>
        </li>
      </ul>

      <template v-else-if="group.block">
        <h2 v-if="group.block.type === 'heading' && group.block.level === 1" class="reader__h reader__h--1">
          <template v-for="(span, si) in group.block.spans" :key="si">
            <strong v-if="span.bold">{{ span.text }}</strong>
            <code v-else-if="span.code" class="reader__code">{{ span.text }}</code>
            <template v-else>{{ span.text }}</template>
          </template>
        </h2>
        <h3 v-else-if="group.block.type === 'heading' && group.block.level === 2" class="reader__h reader__h--2">
          <template v-for="(span, si) in group.block.spans" :key="si">
            <strong v-if="span.bold">{{ span.text }}</strong>
            <code v-else-if="span.code" class="reader__code">{{ span.text }}</code>
            <template v-else>{{ span.text }}</template>
          </template>
        </h3>
        <h4 v-else-if="group.block.type === 'heading'" class="reader__h reader__h--3">
          <template v-for="(span, si) in group.block.spans" :key="si">
            <strong v-if="span.bold">{{ span.text }}</strong>
            <code v-else-if="span.code" class="reader__code">{{ span.text }}</code>
            <template v-else>{{ span.text }}</template>
          </template>
        </h4>

        <blockquote v-else-if="group.block.type === 'quote'" class="reader__quote">
          <template v-for="(span, si) in group.block.spans" :key="si">
            <strong v-if="span.bold">{{ span.text }}</strong>
            <code v-else-if="span.code" class="reader__code">{{ span.text }}</code>
            <template v-else>{{ span.text }}</template>
          </template>
        </blockquote>

        <pre v-else-if="group.block.type === 'code'" class="reader__pre"><code>{{ group.block.text }}</code></pre>

        <hr v-else-if="group.block.type === 'divider'" class="reader__hr" />

        <p v-else-if="group.block.type === 'paragraph'" class="reader__p">
          <template v-for="(span, si) in group.block.spans" :key="si">
            <strong v-if="span.bold">{{ span.text }}</strong>
            <code v-else-if="span.code" class="reader__code">{{ span.text }}</code>
            <template v-else>{{ span.text }}</template>
          </template>
        </p>
      </template>
    </template>
  </div>

  <div v-else class="reader__empty">
    <p>这篇笔记还没有正文。</p>
    <span>点击「编辑笔记」补充内容，支持标题、列表、加粗、引用与代码块。</span>
  </div>
</template>

<style scoped>
.reader {
  font-size: 14px;
  line-height: 1.9;
  color: var(--ink);
  word-break: break-word;
}
.reader > * + * {
  margin-top: 16px;
}
.reader__h {
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.45;
  color: var(--ink);
}
.reader__h--1 {
  font-size: 22px;
}
.reader__h--2 {
  font-size: 18px;
}
.reader__h--3 {
  font-size: 15.5px;
}
.reader__p {
  color: var(--ink-2);
  white-space: pre-wrap;
}
.reader__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.reader__li {
  display: flex;
  align-items: baseline;
  gap: 11px;
  color: var(--ink-2);
}
.reader__bullet {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  margin-top: 9px;
  border-radius: 50%;
  background: var(--brand);
}
.reader__inline {
  flex: 1;
  min-width: 0;
  white-space: pre-wrap;
}
.reader__quote {
  padding: 12px 16px;
  border-left: 3px solid var(--brand);
  border-radius: 0 var(--r-sm) var(--r-sm) 0;
  background: var(--surface-alt);
  color: var(--ink-2);
  white-space: pre-wrap;
}
.reader__pre {
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface-alt);
  color: var(--ink);
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  font-size: 12.5px;
  line-height: 1.75;
  overflow-x: auto;
  white-space: pre;
}
.reader__code {
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  font-size: 0.9em;
}
.reader strong {
  font-weight: 800;
  color: var(--ink);
}
.reader__hr {
  height: 1px;
  border: 0;
  background: var(--line);
}
.reader__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 46px 16px 50px;
  text-align: center;
}
.reader__empty p {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink-2);
}
.reader__empty span {
  font-size: 12px;
  color: var(--ink-3);
}
</style>
