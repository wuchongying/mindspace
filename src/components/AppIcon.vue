<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '@/types'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: number | string
    strokeWidth?: number
  }>(),
  { size: 20, strokeWidth: 1.8 },
)

/** One consistent line-icon family, drawn on a 24×24 grid. */
const paths: Record<IconName, string> = {
  overview:
    'M3.75 3.75h7v7h-7z M13.25 3.75h7v7h-7z M3.75 13.25h7v7h-7z M13.25 13.25h7v7h-7z',
  tasks: 'M4 6.5l1.5 1.5L8 5.5 M11 6.5h9 M4 12.5l1.5 1.5L8 11.5 M11 12.5h9 M4 18.5l1.5 1.5L8 17.5 M11 18.5h9',
  projects:
    'M3 7.5A1.5 1.5 0 0 1 4.5 6h4.6l2 2h7.4A1.5 1.5 0 0 1 20 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3 17.5z',
  notes: 'M6 3h8l4 4v14H6z M14 3v4h4 M9 12h6 M9 16h5',
  ideas:
    'M9.5 18h5 M10.5 21h3 M12 3a6 6 0 0 0-3.4 10.9c.6.4.9 1 .9 1.6v.5h5v-.5c0-.6.3-1.2.9-1.6A6 6 0 0 0 12 3z',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M9 4v4 M15 10v4 M8 16v4',
  plus: 'M12 5v14 M5 12h14',
  'arrow-right': 'M4 12h16 M14 6l6 6-6 6',
  'arrow-up-right': 'M7 17L17 7 M8 7h9v9',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  close: 'M6 6l12 12 M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3.5 2',
  calendar: 'M4 6h16v14H4z M8 3v5 M16 3v5 M4 10h16',
  spark: 'M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3z M19 17l.5 1.5L21 19l-1.5.5L19 21l-.5-1.5L17 19l1.5-.5L19 17z',
  layers: 'M12 3l9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  file: 'M6 3h8l4 4v14H6z M14 3v4h4 M9 12h6 M9 16h4',
  'chevron-left': 'M15 5l-7 7 7 7',
  'chevron-down': 'M6 9l6 6 6-6',
  edit: 'M4 20h4l11-11a2.83 2.83 0 0 0-4-4L4 16v4z M14.5 5.5l4 4',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M17 17l4 4',
  inbox: 'M3 6h18v12H3z M3 12h5l1.5 2h5L16 12h5',
  alert: 'M12 8v5 M12 17h.01 M10.3 4.3L2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  unlink: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71 M3 3l18 18',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z',
  pin: 'M9 3.5h6 M9.5 3.5v6l-3 3v1.5h11v-1.5l-3-3v-6 M12 14v6.5',
  tag: 'M3.5 11.5V4.5a1 1 0 0 1 1-1h7l8.5 8.5-8 8z M7.5 7.5h.01',
  folder: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h4.6l2 2h7.4A1.5 1.5 0 0 1 20 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3 17.5z',
  sort: 'M4 6.5h12 M4 12h9 M4 17.5h6 M17 5v14 M17 19l-2.5-2.5 M17 19l2.5-2.5',
  'book-open': 'M12 6.5C10 4.8 7.5 4.3 4 4.5v14c3.5-.2 6 .3 8 2 2-1.7 4.5-2.2 8-2v-14c-3.5-.2-6 .3-8 2z M12 6.5v14',
  'list-bullet': 'M9 6.5h11 M9 12h11 M9 17.5h11 M4.5 6.5h.01 M4.5 12h.01 M4.5 17.5h.01',
  'list-ordered': 'M10 6.5h10 M10 12h10 M10 17.5h10 M4 5.5l1-1v4 M3.5 11.5a1.5 1.5 0 1 1 2.6 1L4 15.5h2.5 M4 17h2l-2 2.5h2',
  quote: 'M9 7H5.5A1.5 1.5 0 0 0 4 8.5v4A1.5 1.5 0 0 0 5.5 14H8v3c0 1-1 2-3 2 M19 7h-3.5A1.5 1.5 0 0 0 14 8.5v4a1.5 1.5 0 0 0 1.5 1.5H18v3c0 1-1 2-3 2',
  'code-block': 'M3.5 5.5h17v13h-17z M8 10l-2 2 2 2 M12 14h4 M8.5 8.5h7',
  'code-inline': 'M8.5 8L5 12l3.5 4 M15.5 8L19 12l-3.5 4 M13.5 5.5l-3 13',
  image: 'M3.5 5.5h17v13h-17z M3.5 15.5l4.5-4.5 3.5 3.5 3-3 6 6 M8.5 9.5h.01',
  minus: 'M5 12h14',
  maximize: 'M8 3.5H4.5a1 1 0 0 0-1 1V8 M16 3.5h3.5a1 1 0 0 1 1 1V8 M3.5 16v3.5a1 1 0 0 0 1 1H8 M20.5 16v3.5a1 1 0 0 1-1 1H16',
  restore: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1 M3.5 4.5v4h4',
  undo: 'M4 9h9a5 5 0 0 1 0 10h-3 M4 9l4-4 M4 9l4 4',
  redo: 'M20 9h-9a5 5 0 0 0 0 10h3 M20 9l-4-4 M20 9l-4 4',
}

const d = computed(() => paths[props.name])
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="d" />
  </svg>
</template>
