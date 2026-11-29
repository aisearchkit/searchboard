// One-time Monaco setup. Monaco is bundled with the app and never loaded from a
// CDN, because Searchboard must also work on networks without internet access.

import { loader } from "@monaco-editor/react"
import * as monaco from "monaco-editor"
import EditorWorker from "monaco-editor/editor/editor.worker?worker"
import JsonWorker from "monaco-editor/language/json/json.worker?worker"

export const CONSOLE_LANGUAGE = "searchboard-console"

let configured = false

/** Configures workers and registers the console language. Safe to call repeatedly. */
export function setupMonaco(): typeof monaco {
  if (configured) return monaco
  configured = true

  self.MonacoEnvironment = {
    getWorker: (_id, label) => (label === "json" ? new JsonWorker() : new EditorWorker()),
  }
  loader.config({ monaco })

  monaco.languages.register({ id: CONSOLE_LANGUAGE })
  monaco.languages.setLanguageConfiguration(CONSOLE_LANGUAGE, {
    comments: { lineComment: "#" },
    brackets: [
      ["{", "}"],
      ["[", "]"],
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: '"', close: '"', notIn: ["string"] },
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: '"', close: '"' },
    ],
  })
  monaco.languages.setMonarchTokensProvider(CONSOLE_LANGUAGE, {
    tokenizer: {
      root: [
        [/^\s*#.*$/, "comment"],
        [/^(GET|POST|PUT|DELETE|HEAD|PATCH)\b/i, "keyword"],
        [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "type"], // property names
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/\b(?:true|false|null)\b/, "keyword"],
        [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
        [/[{}[\]]/, "delimiter.bracket"],
      ],
    },
  })
  return monaco
}

export { monaco }
