export type CodeLanguage = "json" | "yaml";
export type MessageLanguage = "ko" | "en";

export interface FormatError {
  /** 1부터 시작하는 줄 번호 */
  line: number;
  message: string;
}

export type FormatResult =
  | { ok: true; text: string }
  | { ok: false; errors: FormatError[] };

/** 한 줄로 만든 결과. 한 줄로 쓸 수 없는 내용이면 null */
export type OneLineResult = { text: string; comments_removed: boolean } | null;
