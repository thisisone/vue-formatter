// 자동저장: 켜져 있으면 입력이 멈췄을 때와 브라우저를 닫거나 탭을 떠날 때 내용을 localStorage 에 저장
import { is_code_language } from "./format";
import type { CodeLanguage } from "./format";

const ENABLED_KEY = "autosave";
const DRAFT_KEY = "autosave-draft";

export interface Draft {
  source: string;
  code_language: CodeLanguage;
}

/** 기본은 켜짐. 직접 껐거나 저장소를 쓸 수 없는 환경이면 꺼진 것으로 봄 */
export const is_autosave_enabled = () => {
  try {
    return localStorage.getItem(ENABLED_KEY) !== "off";
  } catch {
    return false;
  }
};

/** 끄면 저장해 둔 내용도 지움. 저장소를 쓸 수 없으면 false */
export const set_autosave_enabled = (enabled: boolean) => {
  try {
    if (enabled) {
      localStorage.setItem(ENABLED_KEY, "on");
    } else {
      localStorage.setItem(ENABLED_KEY, "off");
      localStorage.removeItem(DRAFT_KEY);
    }
    return true;
  } catch {
    return false;
  }
};

/** 저장 공간이 부족하면 false */
export const save_draft = (draft: Draft) => {
  // 다른 탭에서 껐을 수도 있으므로 저장소의 값을 다시 확인
  if (!is_autosave_enabled()) return true;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
};

export const load_draft = (): Draft | null => {
  if (!is_autosave_enabled()) return null;
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    if (typeof draft?.source !== "string") return null;
    return {
      source: draft.source,
      code_language: is_code_language(draft.code_language) ? draft.code_language : "json",
    };
  } catch {
    return null;
  }
};
