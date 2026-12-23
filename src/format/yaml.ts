import { isAlias, isCollection, isScalar, LineCounter, parseAllDocuments, visit } from "yaml";
import type { Document, ErrorCode, ScalarTag, Tags, YAMLParseError } from "yaml";
import type { FormatError, FormatResult, MessageLanguage, OneLineResult } from "./types";

const MESSAGES_KO: Partial<Record<ErrorCode, string>> = {
  BAD_ALIAS: "별칭(*)이나 앵커(&) 표기가 잘못되었습니다.",
  BAD_DIRECTIVE: "지시문(%) 표기가 잘못되었습니다.",
  BAD_DQ_ESCAPE: "큰따옴표 문자열의 역슬래시(\\) 표기가 잘못되었습니다.",
  BAD_INDENT: "들여쓰기가 맞지 않거나 괄호가 닫히지 않았습니다.",
  BAD_SCALAR_START: "값을 시작할 수 없는 문자입니다. 따옴표로 감싸 주세요.",
  BLOCK_AS_IMPLICIT_KEY: "한 줄에 '키: 값'이 겹쳐 있거나 들여쓰기가 맞지 않습니다.",
  BLOCK_IN_FLOW: "{ }나 [ ] 안에서는 여러 줄 블록을 쓸 수 없습니다.",
  DUPLICATE_KEY: "같은 키가 중복되어 있습니다.",
  MISSING_CHAR: "필요한 기호(콜론, 쉼표, 따옴표, 괄호, 공백 등)가 빠졌습니다.",
  MULTILINE_IMPLICIT_KEY: "키가 여러 줄에 걸쳐 있습니다. 콜론(:)이 빠졌는지 확인해 주세요.",
  MULTIPLE_ANCHORS: "앵커(&)가 여러 개 붙어 있습니다.",
  MULTIPLE_TAGS: "태그(!)가 여러 개 붙어 있습니다.",
  TAB_AS_INDENT: "들여쓰기에 탭을 쓸 수 없습니다. 공백으로 바꿔 주세요.",
  TAG_RESOLVE_FAILED: "태그(!)를 해석할 수 없습니다.",
  UNEXPECTED_TOKEN: "예상하지 못한 내용이 있습니다.",
};

/** 숫자를 원래 적힌 그대로 출력 → 큰 숫자의 정밀도나 표기가 바뀌지 않음 */
const keep_number_source = (tags: Tags): Tags =>
  tags.map((tag) => {
    if (typeof tag === "string" || !/:(int|float)$/.test(tag.tag)) return tag;
    const scalar_tag = tag as ScalarTag;
    return {
      ...scalar_tag,
      stringify: (item, ctx, on_comment, on_chomp_keep) =>
        item.source ??
        scalar_tag.stringify?.(item, ctx, on_comment, on_chomp_keep) ??
        String(item.value),
    } satisfies ScalarTag;
  });

/** 정의되지 않은 별칭은 파서가 오류로 알려주지 않으므로 직접 찾음 */
const find_unresolved_aliases = (
  doc: Document.Parsed,
  line_at: (offset: number) => number,
  language: MessageLanguage
) => {
  const errors: FormatError[] = [];
  const anchors = new Set<string>();
  visit(doc, {
    Node: (_key, node) => {
      if (isAlias(node)) {
        if (anchors.has(node.source)) return;
        errors.push({
          line: line_at(node.range?.[0] ?? 0),
          message:
            language === "ko"
              ? `별칭 *${node.source}에 해당하는 앵커(&${node.source})가 앞에 없습니다.`
              : `No earlier anchor &${node.source} for alias *${node.source}.`,
        });
      } else if ((isScalar(node) || "items" in node) && node.anchor) {
        anchors.add(node.anchor);
      }
    },
  });
  return errors;
};

/** 닫히지 않은 따옴표는 문서 끝이 아니라 따옴표가 시작된 곳을 가리킴 */
const error_offset = (doc: Document.Parsed, error: YAMLParseError) => {
  let offset = error.pos[0];
  if (!/^Missing closing ["']quote/.test(error.message)) return offset;
  visit(doc, {
    Scalar: (_key, node) => {
      if (!node.type?.startsWith("QUOTE") || !node.range) return;
      const [start, , end] = node.range;
      if (start <= error.pos[0] && error.pos[0] <= end) {
        offset = start;
        return visit.BREAK;
      }
    },
  });
  return offset;
};

/** 문서 전체가 { } 나 [ ] 로 압축되어 있으면 여러 줄로 펼침 */
const expand_flow_root = (doc: Document.Parsed) => {
  if (!isCollection(doc.contents) || !doc.contents.flow) return;
  visit(doc, {
    Collection: (_key, node) => {
      if (node.items.length) node.flow = false;
    },
  });
};

export const format_yaml = (text: string, language: MessageLanguage): FormatResult => {
  const line_counter = new LineCounter();
  const line_at = (offset: number) => Math.max(1, line_counter.linePos(offset).line);
  const parsed = parseAllDocuments(text, {
    lineCounter: line_counter,
    prettyErrors: false,
    customTags: keep_number_source,
  });
  const docs = [...parsed] as Document.Parsed[];

  const errors = docs.flatMap((doc) => [
    ...doc.errors.map((error) => ({
      line: line_at(error_offset(doc, error)),
      message: (language === "ko" && MESSAGES_KO[error.code]) || error.message,
    })),
    ...find_unresolved_aliases(doc, line_at, language),
  ]);
  if (errors.length) return { ok: false, errors };

  const formatted = docs
    .map((doc, index) => {
      if (index > 0 && doc.directives) doc.directives.docStart = true;
      expand_flow_root(doc);
      return doc.toString({ indent: 2, lineWidth: 0 });
    })
    .join("");
  return { ok: true, text: formatted || text };
};

/** 해석 가능한 YAML 을 { } / [ ] 표기로 한 줄로 만듦.
    주석은 한 줄에 쓸 수 없어 빠지고, 문서가 여러 개이거나 지시문이 있으면 만들 수 없음 */
export const yaml_to_one_line = (text: string): OneLineResult => {
  const docs = [...parseAllDocuments(text, { customTags: keep_number_source })] as Document.Parsed[];
  if (docs.length !== 1 || docs[0].errors.length || !docs[0].contents) return null;

  const [doc] = docs;
  let comments_removed = false;
  const remove_comments = (item: { comment?: string | null; commentBefore?: string | null }) => {
    if (item.comment || item.commentBefore) comments_removed = true;
    item.comment = null;
    item.commentBefore = null;
  };

  remove_comments(doc);
  if (doc.directives) doc.directives.docStart = null;
  visit(doc, {
    Node: (_key, node) => {
      remove_comments(node);
      node.spaceBefore = false;
      if (isCollection(node)) {
        node.flow = true;
      } else if (isScalar(node)) {
        // 빈 값은 null 로 적어야 한 줄에서도 뜻이 분명함
        if (node.value === null && !node.source) node.source = "null";
        if (typeof node.value === "string" && (node.value.includes("\n") || node.type?.startsWith("BLOCK"))) {
          node.type = "QUOTE_DOUBLE";
        }
      }
    },
  });

  const one_line = doc
    .toString({ lineWidth: 0, doubleQuotedMinMultiLineLength: Infinity })
    .trim();
  return one_line.includes("\n") ? null : { text: one_line, comments_removed };
};
