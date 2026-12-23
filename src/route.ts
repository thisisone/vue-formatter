// 주소와 형식 연결: /json, /yaml
import { is_code_language } from "./format";
import type { CodeLanguage } from "./format";

/** 주소에 형식이 없으면 null */
export const language_from_url = (): CodeLanguage | null => {
  const name = window.location.pathname.replace(/^\/|\/$/g, "").toLowerCase();
  return is_code_language(name) ? name : null;
};

/** ?lang=en 같은 나머지 주소는 유지하고 경로만 바꿈 */
export const set_language_url = (value: CodeLanguage) => {
  const url = new URL(window.location.href);
  url.pathname = `/${value}`;
  window.history.replaceState(window.history.state, "", url);
};
