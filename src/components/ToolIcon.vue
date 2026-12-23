<script setup lang="ts">
// 들여쓰기 / 한줄로 아이콘. 글줄은 currentColor 라서 테마에 따라 어두운색 ↔ 밝은색으로 바뀜
defineProps<{ name: "indent" | "one-line" }>();
</script>

<template>
  <!-- 두 아이콘의 크기와 굵기가 같도록 같은 크기의 viewBox 를 씀 -->
  <svg
    :viewBox="name === 'indent' ? '24 69 258 204' : '24 -1 258 204'"
    width="35"
    height="28"
    fill="none"
    stroke="currentColor"
    stroke-width="10"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <path
      d="M53 76H41a10 10 0 0 0 0 20h1v9h4V80h3v25h4z"
      fill="currentColor"
      stroke="none"
    />
    <path d="M68 80H270M68 100H270M68 120H208" />
    <template v-if="name === 'indent'">
      <path d="M132 151H270M132 171H270M132 191H226" />
      <path d="M68 222H270M68 242H270M68 262H197" />
      <path d="M64 136V158M64 184V206M120 141H140M120 201H140" stroke="#94a3b8" stroke-width="4" />
      <path d="M116 136V206" stroke="#3b82f6" stroke-width="6" />
      <path d="M68 171H104M91 157L105 171L91 185" stroke="#3b82f6" stroke-width="11" stroke-linejoin="round" />
    </template>
  </svg>
</template>
