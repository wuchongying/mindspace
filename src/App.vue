<script setup lang="ts">
import { RouterView } from 'vue-router'
import ImageLightbox from '@/components/notes/ImageLightbox.vue'
</script>

<template>
  <RouterView />
  <!-- One shared preview layer for every note surface (read-only + editor).
       It teleports to <body> and sits above all dialogs. -->
  <ImageLightbox />
</template>
