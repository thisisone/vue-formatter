<script setup lang="ts">
// 줄 번호 + 오류 줄 강조가 있는 입력창
// 줄바꿈 없이(white-space: pre) 모든 줄 높이가 같아서, 화면에 보이는 줄만 계산해서 그림
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { FormatError } from "../format";
import { t } from "../i18n";

const LINE_HEIGHT = 22;
const PADDING = 12;

const props = defineProps<{
  errors: FormatError[];
  placeholder: string;
  /** 탭 키를 누르면 넣을 글자. YAML 은 들여쓰기에 탭 문자를 쓸 수 없어 공백을 씀 */
  tabText: string;
}>();
const model = defineModel<string>({ required: true });

const textarea = ref<HTMLTextAreaElement>();
const scroll_top = ref(0);
const height = ref(0);
const line_height = ref(LINE_HEIGHT);
let observer: ResizeObserver | undefined;

const line_count = computed(() => model.value.split("\n").length);
const error_by_line = computed(
  () => new Map(props.errors.map((error) => [error.line, error.message]))
);
const visible_lines = computed(() => {
  const first = Math.max(1, Math.floor((scroll_top.value - PADDING) / line_height.value));
  const last = Math.min(
    line_count.value,
    Math.ceil((scroll_top.value + height.value) / line_height.value) + 1
  );
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => {
    const line = first + index;
    return {
      line,
      error: error_by_line.value.get(line),
      top: `${PADDING + (line - 1) * line_height.value - scroll_top.value}px`,
    };
  });
});
const gutter_width = computed(
  () => `calc(${Math.max(2, String(line_count.value).length)}ch + 2.6rem)`
);

/** 화면 위치를 다시 읽음.
    화면 배율에 따라 실제 줄 높이가 미세하게 달라져 긴 문서에서 어긋나므로 실제 높이로 계산 */
const measure = () => {
  const element = textarea.value;
  if (!element) return;
  height.value = element.clientHeight;
  scroll_top.value = element.scrollTop;
  line_height.value =
    element.scrollHeight > element.clientHeight
      ? (element.scrollHeight - PADDING * 2) / line_count.value
      : LINE_HEIGHT;
};
watch(model, measure, { flush: "post" });

/** 해당 줄이 가운데 오도록 스크롤하고 커서를 옮김 */
const go_to_line = (line: number) => {
  const element = textarea.value;
  if (!element) return;
  let start = 0;
  for (let i = 1; i < line; i++) start = element.value.indexOf("\n", start) + 1;
  element.focus({ preventScroll: true });
  element.setSelectionRange(start, start);
  element.scrollTop = PADDING + (line - 0.5) * line_height.value - element.clientHeight / 2;
  element.scrollLeft = 0;
  measure();
};
const scroll_to_top = () => {
  textarea.value?.scrollTo(0, 0);
  measure();
};
/** 실행 취소(Ctrl+Z)가 되도록 브라우저의 입력 명령으로 바꿈 */
const replace_range = (start: number, end: number, text: string) => {
  const element = textarea.value!;
  element.setSelectionRange(start, end);
  const done = text
    ? document.execCommand("insertText", false, text)
    : document.execCommand("delete");
  if (!done) {
    element.setRangeText(text, start, end, "end");
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }
};

/** Esc 를 누른 직후의 탭은 원래대로 다음 버튼으로 이동 (키보드만 쓰는 경우 편집기에 갇히지 않게) */
let leave_on_tab = false;
const on_keydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    leave_on_tab = true;
    return;
  }
  // Shift+Tab 을 누르려고 Shift 를 먼저 눌러도 Esc 상태를 유지
  if (event.key === "Shift") return;
  const leaving = leave_on_tab;
  leave_on_tab = false;
  if (event.key !== "Tab" || leaving || event.isComposing) return;
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();

  const element = textarea.value!;
  const { value, selectionStart: start, selectionEnd: end } = element;
  const has_lines = value.slice(start, end).includes("\n");
  if (!event.shiftKey && !has_lines) {
    replace_range(start, end, props.tabText);
    return;
  }

  // 여러 줄을 선택했거나 Shift+Tab 이면 줄 단위로 들여쓰기 / 내어쓰기
  const from = value.lastIndexOf("\n", start - 1) + 1;
  // 다음 줄 맨 앞까지 선택된 경우 그 줄은 빼고 처리
  const last = has_lines && value[end - 1] === "\n" ? end - 1 : end;
  const next_break = value.indexOf("\n", last);
  const to = next_break < 0 ? value.length : next_break;
  const before = value.slice(from, to);
  const after = before
    .split("\n")
    .map((line) =>
      event.shiftKey ? line.replace(/^(\t| {1,2})/, "") : line && props.tabText + line
    )
    .join("\n");
  if (after === before) return;
  replace_range(from, to, after);
  if (has_lines) {
    element.setSelectionRange(from, from + after.length);
  } else {
    const removed = before.length - after.length;
    element.setSelectionRange(Math.max(from, start - removed), Math.max(from, end - removed));
  }
};
defineExpose({ go_to_line, scroll_to_top });

onMounted(() => {
  observer = new ResizeObserver(measure);
  observer.observe(textarea.value!);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div
    class="editor"
    :style="{
      '--gutter': gutter_width,
      '--line-height': `${LINE_HEIGHT}px`,
      '--padding': `${PADDING}px`,
    }"
  >
    <div class="editor-gutter" aria-hidden="true">
      <div
        v-for="item in visible_lines"
        :key="item.line"
        class="editor-number"
        :class="{ 'is-error': item.error }"
        :style="{ top: item.top }"
        :title="item.error"
      >
        <span v-if="item.error" class="editor-mark">!</span>
        {{ item.line }}
      </div>
    </div>
    <div class="editor-body">
      <template v-for="item in visible_lines" :key="item.line">
        <div v-if="item.error" class="editor-error-line" :style="{ top: item.top }" />
      </template>
      <textarea
        ref="textarea"
        v-model="model"
        class="editor-input"
        wrap="off"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        :aria-label="t('editor')"
        :aria-invalid="errors.length > 0"
        :placeholder="placeholder"
        @keydown="on_keydown"
        @blur="leave_on_tab = false"
        @scroll="measure"
      />
    </div>
  </div>
</template>

<style scoped>
.editor {
  --danger: #dc2626;
  display: flex;
  flex: 1;
  min-height: 8rem;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 0.6rem;
  background: var(--field);
  font: 14px / var(--line-height) ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}
:root[data-theme="dark"] .editor {
  --danger: #f87171;
}
.editor:focus-within {
  border-color: var(--brand-1);
  box-shadow: 0 0 0 4px var(--brand-soft);
}
.editor-gutter {
  position: relative;
  flex: none;
  width: var(--gutter);
  overflow: hidden;
  border-right: 1px solid var(--line);
  color: var(--muted);
  user-select: none;
}
.editor-number {
  position: absolute;
  right: 0.7rem;
  left: 0.5rem;
  text-align: right;
}
.editor-number.is-error {
  color: var(--danger);
  font-weight: 700;
}
.editor-mark {
  position: absolute;
  top: 3px;
  left: 0;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #dc2626;
  color: #fff;
  font-size: 12px;
  line-height: 16px;
  text-align: center;
}
.editor-body {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.editor-error-line {
  position: absolute;
  right: 4px;
  left: 4px;
  height: var(--line-height);
  border: 1.5px solid var(--danger);
  border-radius: 4px;
  background: color-mix(in srgb, var(--danger) 10%, transparent);
  pointer-events: none;
}
.editor-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: var(--padding);
  border: 0;
  outline: none;
  resize: none;
  overflow: auto;
  background: transparent;
  color: var(--fg);
  font: inherit;
  white-space: pre;
  tab-size: 2;
}
.editor-input::placeholder {
  color: var(--muted);
}
/* 고대비(강제 색상) 모드에서도 오류 표시는 빨간색 유지 */
@media (forced-colors: active) {
  .editor,
  :root[data-theme="dark"] .editor {
    --danger: #ef4444;
  }
  .editor-number.is-error,
  .editor-mark,
  .editor-error-line {
    forced-color-adjust: none;
  }
}
</style>
