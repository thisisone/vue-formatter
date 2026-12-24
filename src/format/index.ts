import { LANGUAGES } from "./languages";
import type {
  CodeLanguage,
  CommaStyle,
  FormatResult,
  MessageLanguage,
  OneLineResult,
} from "./types";

export { is_code_language, LANGUAGES, search_languages } from "./languages";
export type { CodeLanguage, CommaStyle, FormatError, FormatResult } from "./types";

/** 정렬한 코드를 돌려줌. 해석할 수 없으면 줄마다 하나씩 오류를 돌려줌 */
export const format_code = (
  source: string,
  code_language: CodeLanguage,
  message_language: MessageLanguage,
  comma_style: CommaStyle = "end"
): FormatResult => {
  // BOM 제거 + 줄바꿈 통일 (textarea 의 줄 번호와 맞추기 위함)
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const result = LANGUAGES[code_language].format(text, message_language, comma_style);
  if (result.ok) return result;

  // 한 실수에서 오류가 여러 개 이어지므로 줄마다 첫 오류만 남김
  const by_line = new Map<number, string>();
  for (const { line, message } of result.errors) {
    if (!by_line.has(line)) by_line.set(line, message);
  }
  const errors = [...by_line]
    .map(([line, message]) => ({ line, message }))
    .sort((a, b) => a.line - b.line);
  return { ok: false, errors };
};

/** 정렬에 성공한 코드를 한 줄로 만듦 */
export const to_one_line = (source: string, code_language: CodeLanguage): OneLineResult =>
  LANGUAGES[code_language].to_one_line(source);
