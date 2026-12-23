<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  is_autosave_enabled,
  load_draft,
  save_draft,
  set_autosave_enabled,
} from "./autosave";
import CodeEditor from "./components/CodeEditor.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import ThemeToggle from "./components/ThemeToggle.vue";
import { format_code, LANGUAGES, to_one_line } from "./format";
import type { CodeLanguage, FormatError } from "./format";
import { language, t } from "./i18n";

/** 오류가 아주 많을 때 목록에 보여줄 최대 개수 (줄 강조는 전부 표시) */
const MAX_LISTED_ERRORS = 50;

document.documentElement.lang = language;
document.title = t("appTitle");

const draft = load_draft();
const code_language = ref<CodeLanguage>(draft?.code_language ?? "json");
const source = ref(draft?.source ?? "");
const autosave = ref(is_autosave_enabled());
/** 정렬된 상태 → 버튼이 "한줄로" 로 바뀜 */
const is_formatted = ref(false);
/** 한 줄로 만들기 전의 코드. 다시 정렬할 때 그대로 되돌림 (YAML 주석 등 보존) */
let before_one_line: string | null = null;
const errors = ref<FormatError[]>([]);
const status = ref("");
const editor = ref<InstanceType<typeof CodeEditor>>();

// 코드나 형식이 바뀌면 이전 결과는 더 이상 맞지 않으므로 지움
watch(
  [source, code_language],
  () => {
    errors.value = [];
    status.value = "";
    is_formatted.value = false;
    before_one_line = null;
  },
  { flush: "sync" }
);

const run_format = async () => {
  const result = format_code(
    before_one_line ?? source.value,
    code_language.value,
    language
  );
  if (result.ok) {
    source.value = result.text;
    errors.value = [];
    is_formatted.value = true;
    status.value = t("formatted");
    await nextTick();
    editor.value?.scroll_to_top();
  } else {
    errors.value = result.errors;
    status.value = "";
    await nextTick();
    editor.value?.go_to_line(result.errors[0].line);
  }
};

const run_one_line = () => {
  const formatted = source.value;
  const result = to_one_line(formatted, code_language.value);
  if (!result) {
    status.value = t("oneLineFailed");
    return;
  }
  source.value = result.text;
  is_formatted.value = false;
  before_one_line = formatted;
  status.value = t(
    result.comments_removed ? "oneLineCommentsRemoved" : "oneLineDone"
  );
};

const save = () => {
  if (!autosave.value) return;
  const saved = save_draft({
    source: source.value,
    code_language: code_language.value,
  });
  if (!saved) status.value = t("autosaveFailed");
};
const on_autosave_change = () => {
  if (set_autosave_enabled(autosave.value)) {
    save();
  } else {
    autosave.value = false;
    status.value = t("autosaveFailed");
  }
};
// 강제 종료처럼 닫힘 이벤트가 안 오는 경우에 대비해 입력이 멈추면 바로 저장
let save_timer: ReturnType<typeof setTimeout> | undefined;
watch([source, code_language], () => {
  clearTimeout(save_timer);
  save_timer = setTimeout(save, 500);
});
// 모바일에서는 닫을 때 pagehide 가 안 올 수 있어 화면이 가려질 때도 저장
const on_visibility_change = () => {
  if (document.visibilityState === "hidden") save();
};
onMounted(() => {
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", on_visibility_change);
});
onBeforeUnmount(() => {
  clearTimeout(save_timer);
  window.removeEventListener("pagehide", save);
  document.removeEventListener("visibilitychange", on_visibility_change);
});

const copy = async () => {
  try {
    await navigator.clipboard.writeText(source.value);
    status.value = t("copied");
  } catch {
    status.value = t("copyFailed");
  }
};
</script>

<template>
  <div class="glow" aria-hidden="true" />
  <!-- 화면 전체를 쓰고, 도구 줄과 오류 목록을 뺀 나머지를 편집기가 모두 차지함 -->
  <main class="relative z-10 flex h-dvh flex-col gap-2 p-2">
    <header class="flex flex-wrap items-center gap-2">
      <div class="mr-2 flex items-center gap-2">
        <img src="/icon-192.png" alt="" width="32" height="32" class="rounded-lg" />
        <h1 class="text-gradient text-xl font-extrabold">{{ t("appTitle") }}</h1>
      </div>
      <LanguagePicker v-model="code_language" />
      <p v-if="status" class="text-muted text-sm" role="status">{{ status }}</p>
      <div class="ml-auto flex items-center gap-2">
        <label
          class="flex cursor-pointer items-center gap-1.5 text-sm whitespace-nowrap"
          :title="t('autosaveHint')"
        >
          <input
            v-model="autosave"
            type="checkbox"
            class="size-4 accent-[var(--brand-1)]"
            @change="on_autosave_change"
          />
          {{ t("autosave") }}
        </label>
        <button
          type="button"
          class="btn btn-sm"
          :disabled="!source.trim()"
          @click="copy"
        >
          {{ t("copy") }}
        </button>
        <button
          type="button"
          class="btn btn-primary btn-sm min-w-[5.5rem] !px-2"
          :disabled="!source.trim()"
          @click="is_formatted ? run_one_line() : run_format()"
        >
          {{ t(is_formatted ? "oneLine" : "format") }}
        </button>
        <ThemeToggle />
      </div>
    </header>

    <CodeEditor
      ref="editor"
      v-model="source"
      :errors="errors"
      :placeholder="
        t('placeholder', { language: LANGUAGES[code_language].label })
      "
    />

    <div v-if="errors.length" class="errors" role="alert">
      <p class="font-semibold">
        {{ t("errorCount", { count: errors.length }) }}
      </p>
      <ul class="mt-1 max-h-[20vh] overflow-auto">
        <li
          v-for="error in errors.slice(0, MAX_LISTED_ERRORS)"
          :key="error.line"
        >
          <button
            type="button"
            class="error-item"
            @click="editor?.go_to_line(error.line)"
          >
            <strong>{{ t("line", { line: error.line }) }}</strong>
            <span>{{ error.message }}</span>
          </button>
        </li>
        <li v-if="errors.length > MAX_LISTED_ERRORS" class="px-2">…</li>
      </ul>
    </div>
  </main>
</template>

<style scoped>
.errors {
  flex: none;
  padding: 0.5rem 0.75rem;
  border: 1px solid #dc2626;
  border-radius: 0.9rem;
  background: rgb(220 38 38 / 8%);
  font-size: 0.875rem;
}
.error-item {
  display: flex;
  gap: 0.75rem;
  width: 100%;
  padding: 0.25rem 0.5rem;
  border-radius: 0.5rem;
  text-align: left;
}
.error-item strong {
  flex: none;
}
.error-item:hover {
  background: rgb(220 38 38 / 12%);
}
/* 고대비(강제 색상) 모드에서도 오류 테두리는 빨간색 유지 */
@media (forced-colors: active) {
  .errors {
    forced-color-adjust: none;
    border-color: #ef4444;
    background: Canvas;
    color: CanvasText;
  }
}
</style>
