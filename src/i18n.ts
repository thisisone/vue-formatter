const messages = {
  ko: {
    appTitle: "들여쓰기 정리",
    language: "형식",
    currentLanguage: "현재 선택된 형식",
    searchLanguage: "형식 검색",
    search: "검색",
    noLanguage: "일치하는 형식이 없습니다",
    placeholder: "{language} 코드를 붙여넣으세요",
    editor: "코드 입력",
    format: "정렬하기",
    indent: "들여쓰기",
    indentV2: "들여쓰기 v2 (콤마를 줄 앞에)",
    oneLine: "한줄로",
    oneLineDone: "한 줄로 만들었습니다.",
    oneLineCommentsRemoved: "한 줄로 만들었습니다. 주석은 빠졌습니다.",
    oneLineFailed: "이 YAML은 한 줄로 만들 수 없습니다.",
    autosave: "자동저장",
    autosaveHint: "브라우저를 닫을 때 저장하고 다시 열면 보여줍니다",
    autosaveFailed: "내용이 너무 크거나 저장소를 쓸 수 없어 자동저장하지 못했습니다.",
    copy: "복사",
    copied: "복사했습니다.",
    copyFailed: "복사하지 못했습니다. 직접 선택해서 복사해 주세요.",
    formatted: "보기 좋게 정렬했습니다.",
    errorCount:
      "해석할 수 없는 부분이 {count}곳 있습니다. 코드는 바꾸지 않았습니다.",
    line: "{line}번째 줄",
  },
  en: {
    appTitle: "Indent Clean",
    language: "Language",
    currentLanguage: "Current language",
    searchLanguage: "Search language",
    search: "Search",
    noLanguage: "No matching language",
    placeholder: "Paste your {language} here",
    editor: "Code input",
    format: "Format",
    indent: "Indent",
    indentV2: "Indent v2 (commas first)",
    oneLine: "One line",
    oneLineDone: "Converted to one line.",
    oneLineCommentsRemoved: "Converted to one line. Comments were removed.",
    oneLineFailed: "This YAML cannot be written on one line.",
    autosave: "Autosave",
    autosaveHint: "Saves when you close the browser and restores when you return",
    autosaveFailed: "Autosave failed: the content is too large or storage is unavailable.",
    copy: "Copy",
    copied: "Copied.",
    copyFailed: "Could not copy. Select the code and copy it manually.",
    formatted: "Formatted.",
    errorCount: "Problems found: {count}. Your code was not changed.",
    line: "Line {line}",
  },
} as const;

export const language =
  new URLSearchParams(window.location.search).get("lang") === "en"
    ? "en"
    : "ko";

export const t = (
  key: keyof typeof messages.ko,
  params: Record<string, string | number> = {}
) =>
  Object.entries(params).reduce<string>(
    (text, [name, value]) => text.replace(`{${name}}`, String(value)),
    messages[language][key]
  );
