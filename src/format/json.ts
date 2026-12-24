import { createScanner, format, printParseErrorCode, visit } from "jsonc-parser";
import type { Edit } from "jsonc-parser";
import type { CommaStyle, FormatError, FormatResult, MessageLanguage } from "./types";

const TRAILING_COMMA = { ko: "마지막 항목 뒤에 쉼표(,)가 있습니다.", en: "Trailing comma." };
const UNKNOWN = { ko: "JSON으로 해석할 수 없습니다.", en: "Invalid JSON." };

const MESSAGES: Record<string, Record<MessageLanguage, string> | undefined> = {
  InvalidSymbol: {
    ko: "알 수 없는 값입니다. 문자열은 큰따옴표(\")로 감싸야 합니다.",
    en: "Unknown value. Strings need double quotes.",
  },
  InvalidNumberFormat: { ko: "숫자 형식이 잘못되었습니다.", en: "Invalid number." },
  PropertyNameExpected: {
    ko: "큰따옴표로 감싼 키 이름이 필요합니다.",
    en: "Expected a double-quoted property name.",
  },
  ValueExpected: { ko: "값이 필요합니다.", en: "Expected a value." },
  ColonExpected: { ko: "키 뒤에 콜론(:)이 필요합니다.", en: "Expected a colon." },
  CommaExpected: { ko: "항목 사이에 쉼표(,)가 필요합니다.", en: "Expected a comma." },
  CloseBraceExpected: { ko: "닫는 중괄호(})가 없습니다.", en: "Missing closing brace (})." },
  CloseBracketExpected: {
    ko: "닫는 대괄호(])가 없습니다.",
    en: "Missing closing bracket (]).",
  },
  EndOfFileExpected: {
    ko: "JSON이 끝난 뒤에 다른 내용이 있습니다.",
    en: "Unexpected content after the end of the JSON.",
  },
  InvalidCommentToken: {
    ko: "JSON에는 주석을 쓸 수 없습니다.",
    en: "Comments are not allowed in JSON.",
  },
  UnexpectedEndOfComment: { ko: "주석이 닫히지 않았습니다.", en: "Unclosed comment." },
  UnexpectedEndOfString: {
    ko: "문자열을 닫는 큰따옴표(\")가 없습니다.",
    en: "Unclosed string.",
  },
  UnexpectedEndOfNumber: { ko: "숫자가 완성되지 않았습니다.", en: "Incomplete number." },
  InvalidUnicode: {
    ko: "유니코드 표기(\\uXXXX)가 잘못되었습니다.",
    en: "Invalid unicode escape.",
  },
  InvalidEscapeCharacter: {
    ko: "역슬래시(\\) 표기가 잘못되었습니다.",
    en: "Invalid escape character.",
  },
  InvalidCharacter: {
    ko: "문자열 안에 쓸 수 없는 문자(탭 등)가 있습니다.",
    en: "Invalid character in a string.",
  },
};

/** 빠진 기호는 다음 토큰이 아니라 바로 앞 내용이 있는 줄의 문제로 표시 */
const MISSING_AFTER_PREVIOUS = new Set([
  "CommaExpected",
  "ColonExpected",
  "ValueExpected",
  "CloseBraceExpected",
  "CloseBracketExpected",
]);

/** jsonc-parser 의 applyEdits 는 수정마다 전체를 복사해서 큰 파일에서 느림 → 한 번에 이어 붙임 */
const apply_edits = (text: string, edits: Edit[]) => {
  const parts: string[] = [];
  let position = 0;
  for (const edit of [...edits].sort((a, b) => a.offset - b.offset)) {
    parts.push(text.slice(position, edit.offset), edit.content);
    position = edit.offset + edit.length;
  }
  parts.push(text.slice(position));
  return parts.join("");
};

export const format_json = (
  text: string,
  language: MessageLanguage,
  comma_style: CommaStyle
): FormatResult => {
  const errors: FormatError[] = [];

  visit(
    text,
    {
      onError: (error_code, offset, _length, start_line) => {
        const code = printParseErrorCode(error_code);
        // 오류 바로 앞의 내용이 있는 글자와 그 줄을 찾음
        let previous = offset - 1;
        let previous_line = start_line + 1;
        while (previous >= 0 && /\s/.test(text[previous])) {
          if (text[previous] === "\n") previous_line--;
          previous--;
        }

        if (text[previous] === "," && /[}\]]/.test(text[offset] ?? "")) {
          errors.push({ line: previous_line, message: TRAILING_COMMA[language] });
          return;
        }
        errors.push({
          line: MISSING_AFTER_PREVIOUS.has(code) ? previous_line : start_line + 1,
          message: (MESSAGES[code] ?? UNKNOWN)[language],
        });
      },
    },
    { disallowComments: true, allowTrailingComma: false }
  );
  if (errors.length) return { ok: false, errors };

  // 글자 그대로 두고 공백만 고침 → 큰 숫자나 1.0 같은 표기가 바뀌지 않음
  const edits = format(text, undefined, { insertSpaces: true, tabSize: 2, eol: "\n" });
  const formatted = apply_edits(text, edits).trim() + "\n";
  if (comma_style === "end") return { ok: true, text: formatted };
  // JSON 문자열 안에는 줄바꿈이 올 수 없으므로 줄 끝의 콤마는 항상 항목 사이의 콤마임
  return { ok: true, text: formatted.replace(/,\n( *)/g, "\n$1, ") };
};

/** 해석 가능한 JSON 에서 공백만 뺌 (값의 표기는 그대로) */
export const json_to_one_line = (text: string) => {
  const scanner = createScanner(text, true);
  const tokens: string[] = [];
  scanner.scan();
  while (scanner.getTokenLength() > 0) {
    tokens.push(text.slice(scanner.getTokenOffset(), scanner.getTokenOffset() + scanner.getTokenLength()));
    scanner.scan();
  }
  return tokens.join("");
};
