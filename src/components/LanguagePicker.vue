<script setup lang="ts">
// 현재 선택된 형식 표시 + 형식 검색란(드롭다운)
import { computed, ref } from "vue";
import { LANGUAGES, search_languages } from "../format";
import type { CodeLanguage } from "../format";
import { t } from "../i18n";

const model = defineModel<CodeLanguage>({ required: true });
// 이미 선택된 형식을 다시 골라도 알림 (v-model 은 값이 바뀔 때만 알림)
const emit = defineEmits<{ select: [value: CodeLanguage] }>();

const query = ref("");
const open = ref(false);
const active_index = ref(0);
const matches = computed(() => search_languages(query.value));

const show = () => {
  open.value = true;
  active_index.value = 0;
};
const close = () => {
  open.value = false;
  query.value = "";
};
// v-model 은 한글 조합이 끝나야 바뀌므로 직접 받아서 입력 중에도 검색
const on_input = (event: Event) => {
  query.value = (event.target as HTMLInputElement).value;
  show();
};
const select = (value: CodeLanguage) => {
  model.value = value;
  emit("select", value);
  close();
};

const on_keydown = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  if (event.key === "Escape") {
    close();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!open.value) return show();
    const count = matches.value.length;
    const step = event.key === "ArrowDown" ? 1 : -1;
    if (count) active_index.value = (active_index.value + step + count) % count;
  } else if (event.key === "Enter" && open.value) {
    event.preventDefault();
    const value = matches.value[active_index.value];
    if (value) select(value);
  }
};
</script>

<template>
  <div class="flex items-center gap-2">
    <output class="current" :aria-label="t('currentLanguage')" :title="t('currentLanguage')">
      {{ LANGUAGES[model].label }}
    </output>
    <div class="relative">
      <input
        :value="query"
        type="text"
        role="combobox"
        class="field search"
        autocomplete="off"
        spellcheck="false"
        aria-autocomplete="list"
        aria-controls="language-options"
        :aria-expanded="open"
        :aria-activedescendant="
          open && matches.length ? `language-${matches[active_index]}` : undefined
        "
        :aria-label="t('searchLanguage')"
        :placeholder="t('searchLanguage')"
        @input="on_input"
        @focus="show"
        @click="show"
        @blur="close"
        @keydown="on_keydown"
      />
      <!-- mousedown 을 막아야 고르기 전에 입력란이 포커스를 잃고 닫히지 않음 -->
      <div v-show="open" class="menu" @mousedown.prevent>
        <ul id="language-options" role="listbox" :aria-label="t('language')">
          <li
            v-for="(value, index) in matches"
            :id="`language-${value}`"
            :key="value"
            role="option"
            class="option"
            :class="{ 'is-active': index === active_index }"
            :aria-selected="value === model"
            @mousemove="active_index = index"
            @click="select(value)"
          >
            <span>{{ LANGUAGES[value].label }}</span>
            <span v-if="value === model" aria-hidden="true">✓</span>
          </li>
        </ul>
        <p v-if="!matches.length" class="text-muted px-2 py-1 whitespace-nowrap" role="status">
          {{ t("noLanguage") }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.current {
  display: flex;
  align-items: center;
  height: 2rem;
  padding: 0 0.7rem;
  border: 1px solid var(--brand-1);
  border-radius: 0.6rem;
  background: var(--brand-soft);
  color: var(--soft-fg);
  font-size: 0.875rem;
  font-weight: 700;
}
.search {
  width: 9rem;
  height: 2rem;
  padding: 0 0.7rem;
  border-radius: 0.6rem;
  font-size: 0.875rem;
}
.menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  min-width: 100%;
  max-height: 50vh;
  overflow: auto;
  padding: 0.25rem;
  border: 1px solid var(--line);
  border-radius: 0.6rem;
  background: var(--card-solid);
  box-shadow: var(--shadow);
  font-size: 0.875rem;
}
.option {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.35rem 0.5rem;
  border-radius: 0.4rem;
  cursor: pointer;
}
.option.is-active {
  background: var(--brand-soft);
}
@media (forced-colors: active) {
  .option.is-active {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
}
/* 좁은 화면에서 제목과 한 줄에 들어가게 해서 편집기 공간 확보 */
@media (max-width: 480px) {
  .search {
    width: 6.5rem;
  }
}
</style>
