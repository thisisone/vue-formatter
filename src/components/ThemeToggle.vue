<script setup lang="ts">
// 다크 / 라이트 모드 전환 버튼
// - 처음엔 시스템 설정을 따름 (index.html 에서 먼저 정해둠)
// - 누르면 바꾸고 localStorage 에 기억 → 다음 방문 때도 유지
// - 직접 고르기 전에는 시스템 설정이 바뀌면 따라감
import { onBeforeUnmount, onMounted, ref } from "vue";

type Theme = "light" | "dark";
const KEY = "theme";

const theme = ref<Theme>(
  document.documentElement.dataset.theme === "dark" ? "dark" : "light"
);

const apply = (t: Theme) => {
  theme.value = t;
  document.documentElement.dataset.theme = t;
};

const toggle = () => {
  const next: Theme = theme.value === "dark" ? "light" : "dark";
  apply(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // 저장 못하는 환경이면 이번 방문 동안만 유지
  }
};

const mq = window.matchMedia("(prefers-color-scheme: dark)");
const on_system_change = (e: MediaQueryListEvent) => {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  if (!saved) apply(e.matches ? "dark" : "light");
};
onMounted(() => mq.addEventListener("change", on_system_change));
onBeforeUnmount(() => mq.removeEventListener("change", on_system_change));
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'"
    :title="theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'"
    @click="toggle"
  >
    <span class="theme-toggle-icon" aria-hidden="true">{{ theme === "dark" ? "☀️" : "🌙" }}</span>
    <span class="theme-toggle-text">{{ theme === "dark" ? "라이트" : "다크" }}</span>
  </button>
</template>
