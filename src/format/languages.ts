import { format_json, json_to_one_line } from "./json";
import { format_yaml, yaml_to_one_line } from "./yaml";
import type {
  CodeLanguage,
  CommaStyle,
  FormatResult,
  MessageLanguage,
  OneLineResult,
} from "./types";

interface LanguageDefinition {
  label: string;
  /** 이름 말고도 검색에 걸릴 단어 (소문자) */
  keywords: string[];
  /** 콤마 위치를 고를 수 있는 형식인지 */
  has_comma_style: boolean;
  format: (
    text: string,
    message_language: MessageLanguage,
    comma_style: CommaStyle
  ) => FormatResult;
  to_one_line: (text: string) => OneLineResult;
}

/** 새 형식은 types.ts 의 CODE_LANGUAGES 와 여기에 추가하면 검색란에도 나옴 */
export const LANGUAGES: Record<CodeLanguage, LanguageDefinition> = {
  json: {
    label: "JSON",
    keywords: ["제이슨"],
    has_comma_style: true,
    format: format_json,
    to_one_line: (text) => ({ text: json_to_one_line(text), comments_removed: false }),
  },
  yaml: {
    label: "YAML",
    keywords: ["yml", "야믈", "야물"],
    has_comma_style: false,
    format: format_yaml,
    to_one_line: yaml_to_one_line,
  },
};

export const is_code_language = (value: unknown): value is CodeLanguage =>
  typeof value === "string" && Object.hasOwn(LANGUAGES, value);

/** "js" 처럼 일부만 쓰거나 "json 파일" 처럼 이름이 들어간 말로도 찾음. 비어 있으면 전체 */
export const search_languages = (query: string): CodeLanguage[] => {
  const text = query.normalize("NFC").trim().toLowerCase();
  return (Object.keys(LANGUAGES) as CodeLanguage[]).filter((value) => {
    const { label, keywords } = LANGUAGES[value];
    return [label.toLowerCase(), ...keywords].some(
      (word) => word.includes(text) || text.includes(word)
    );
  });
};
