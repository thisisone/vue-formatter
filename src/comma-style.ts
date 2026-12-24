// 마지막에 쓴 JSON 들여쓰기 방식(콤마 위치)을 기억함
import type { CommaStyle } from "./format";

const KEY = "comma-style";

export const load_comma_style = (): CommaStyle => {
  try {
    return localStorage.getItem(KEY) === "start" ? "start" : "end";
  } catch {
    return "end";
  }
};

export const save_comma_style = (value: CommaStyle) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // 저장소를 쓸 수 없으면 이번 화면에서만 적용됨
  }
};
