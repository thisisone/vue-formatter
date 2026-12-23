import { defineConfig } from "vite";
import type { Plugin } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { CODE_LANGUAGES } from "./src/format/types";

/** /json, /yaml 로 바로 들어와도 열리도록 json.html, yaml.html 을 만듦 */
const language_pages = (): Plugin => ({
  name: "language-pages",
  apply: "build",
  generateBundle: {
    order: "post",
    handler(_options, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset") throw new Error("index.html 을 찾지 못했습니다.");
      for (const name of CODE_LANGUAGES) {
        this.emitFile({ type: "asset", fileName: `${name}.html`, source: index.source });
      }
    },
  },
});

export default defineConfig({
  plugins: [vue(), tailwindcss(), language_pages()],
});
