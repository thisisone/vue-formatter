<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  is_autosave_enabled,
  load_draft,
  save_draft,
  set_autosave_enabled,
} from "./autosave";
import { load_comma_style, save_comma_style } from "./comma-style";
import CodeEditor from "./components/CodeEditor.vue";
import LanguagePicker from "./components/LanguagePicker.vue";
import ThemeToggle from "./components/ThemeToggle.vue";
import ToolIcon from "./components/ToolIcon.vue";
import { format_code, LANGUAGES, to_one_line } from "./format";
import type { CodeLanguage, CommaStyle, FormatError } from "./format";
import { language, t } from "./i18n";
import { language_from_url, set_language_url } from "./route";
import { BUILD_DATE, VERSION } from "./ver";

/** 오류가 아주 많을 때 목록에 보여줄 최대 개수 (줄 강조는 전부 표시) */
const MAX_LISTED_ERRORS = 50;

document.documentElement.lang = language;
document.title = t("appTitle");

const draft = load_draft();
// 주소에 적힌 형식 → 저장된 형식 → JSON 순서로 고름
const code_language = ref<CodeLanguage>(
  language_from_url() ?? draft?.code_language ?? "json"
);
/** 마지막에 누른 들여쓰기 방식. 오른쪽 "정렬하기" 버튼도 이 방식을 따름 */
const comma_style = ref<CommaStyle>(load_comma_style());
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

const show_errors = async (found: FormatError[]) => {
  errors.value = found;
  status.value = "";
  await nextTick();
  editor.value?.go_to_line(found[0].line);
};

const run_format = async () => {
  const result = format_code(
    before_one_line ?? source.value,
    code_language.value,
    language,
    comma_style.value
  );
  if (result.ok) {
    source.value = result.text;
    errors.value = [];
    is_formatted.value = true;
    status.value = t("formatted");
    await nextTick();
    editor.value?.scroll_to_top();
  } else {
    await show_errors(result.errors);
  }
};

/** 들여쓰기 버튼: 콤마 위치를 정하고 정렬 */
const run_indent = (style: CommaStyle) => {
  if (LANGUAGES[code_language.value].has_comma_style) {
    comma_style.value = style;
    save_comma_style(style);
  }
  return run_format();
};

const run_one_line = async () => {
  // 이미 한 줄이면 되돌릴 코드를 덮어쓰지 않도록 그대로 둠
  if (before_one_line !== null) {
    status.value = t("oneLineDone");
    return;
  }
  // 정렬하지 않고 바로 눌러도 해석 가능한지 먼저 확인
  let formatted = source.value;
  if (!is_formatted.value) {
    const checked = format_code(
      formatted,
      code_language.value,
      language,
      comma_style.value
    );
    if (!checked.ok) return show_errors(checked.errors);
    formatted = checked.text;
  }
  const result = to_one_line(formatted, code_language.value);
  if (!result) {
    status.value = t("oneLineFailed");
    return;
  }
  source.value = result.text;
  errors.value = [];
  is_formatted.value = false;
  before_one_line = formatted;
  status.value = t(
    result.comments_removed ? "oneLineCommentsRemoved" : "oneLineDone"
  );
};

// 안내 문구는 편집기 위에 잠깐 떴다가 사라짐
let status_timer: ReturnType<typeof setTimeout> | undefined;
watch(status, (message) => {
  clearTimeout(status_timer);
  if (message) status_timer = setTimeout(() => (status.value = ""), 4000);
});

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
  clearTimeout(status_timer);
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
    <header class="toolbar flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-2">
        <img src="/icon-192.png" alt="" width="32" height="32" class="rounded-lg" />
        <h1 class="text-gradient text-xl font-extrabold">{{ t("appTitle") }}</h1>
        <span class="text-muted text-xs" :title="BUILD_DATE">v{{ VERSION }}</span>
      </div>
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="btn tool"
          :disabled="!source.trim()"
          :aria-label="t('indent')"
          :title="t('indent')"
          @click="run_indent('end')"
        >
          <ToolIcon name="indent" />
        </button>
        <button
          type="button"
          class="btn tool relative"
          :disabled="
            !source.trim() || !LANGUAGES[code_language].has_comma_style
          "
          :aria-label="t('indentV2')"
          :title="t('indentV2')"
          @click="run_indent('start')"
        >
          <ToolIcon name="indent" />
          <span class="tool-version">v2</span>
        </button>
        <button
          type="button"
          class="btn tool"
          :disabled="!source.trim()"
          :aria-label="t('oneLine')"
          :title="t('oneLine')"
          @click="run_one_line"
        >
          <ToolIcon name="one-line" />
        </button>
      </div>
      <LanguagePicker v-model="code_language" @select="set_language_url" />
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
      :tab-text="code_language === 'yaml' ? '  ' : '\t'"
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
    <p class="toast" role="status">{{ status }}</p>
  </main>
</template>

<style scoped>
/* 상단바 전체를 비율 그대로 줄여 편집기 공간 확보 */
.toolbar {
  zoom: 0.75;
}
/* 옆의 형식 표시, 검색란과 같은 높이 */
.tool {
  height: 2rem;
  padding: 0 0.35rem;
  border-radius: 0.6rem;
  color: #334155;
}
/* 아이콘 위 오른쪽 아래에 겹쳐서 자리를 차지하지 않음 */
.tool-version {
  position: absolute;
  right: 0.2rem;
  bottom: 0.1rem;
  padding: 0 0.15rem;
  border-radius: 0.25rem;
  background: var(--card-solid);
  font-size: 0.875rem;
  font-weight: 800;
  line-height: 1;
}
:root[data-theme="dark"] .tool {
  color: #e2e8f0;
}
/* 자리를 차지하지 않아 문구가 떠도 편집기 크기가 그대로임 */
.toast {
  position: fixed;
  right: 2rem;
  bottom: 1.75rem;
  z-index: 30;
  max-width: calc(100vw - 4rem);
  padding: 0.5rem 0.9rem;
  border: 1px solid var(--brand-1);
  border-radius: 0.6rem;
  background: var(--card-solid);
  box-shadow: var(--shadow);
  font-size: 0.875rem;
  pointer-events: none;
}
.toast:empty {
  visibility: hidden;
}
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
