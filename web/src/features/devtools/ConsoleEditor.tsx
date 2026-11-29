import Editor, { type OnMount } from "@monaco-editor/react"
import type * as Monaco from "monaco-editor"
import { useEffect, useImperativeHandle, useRef, type Ref } from "react"
import type { Schema } from "@/lib/types"
import { complete, type SuggestionKind } from "./completion"
import { parseRequests, requestAtLine, type ConsoleRequest } from "./console"
import { CONSOLE_LANGUAGE, setupMonaco } from "./monaco"

export interface ConsoleEditorHandle {
  /** Runs the request under the cursor. */
  run: () => void
  /** Appends text as a new request at the end of the document. */
  append: (text: string) => void
  focus: () => void
}

interface ConsoleEditorProps {
  value: string
  onChange: (value: string) => void
  schema: Schema | undefined
  onRun: (request: ConsoleRequest | null) => void
  onOpenHistory: () => void
  onTabNavigate: (direction: 1 | -1) => void
  ref?: Ref<ConsoleEditorHandle>
}

// Created lazily so Monaco is only touched after setupMonaco ran.
function completionKind(monaco: ReturnType<typeof setupMonaco>, kind: SuggestionKind) {
  const k = monaco.languages.CompletionItemKind
  switch (kind) {
    case "method":
      return k.Keyword
    case "endpoint":
      return k.Function
    case "index":
      return k.Folder
    case "alias":
      return k.Reference
    case "field":
      return k.Field
    default:
      return k.Property
  }
}

export function ConsoleEditor({ value, onChange, schema, onRun, onOpenHistory, onTabNavigate, ref }: ConsoleEditorProps) {
  // The Monaco callbacks outlive renders, so they read the latest props through refs.
  const schemaRef = useRef(schema)
  const onRunRef = useRef(onRun)
  const onHistoryRef = useRef(onOpenHistory)
  const onTabNavigateRef = useRef(onTabNavigate)
  useEffect(() => {
    schemaRef.current = schema
    onRunRef.current = onRun
    onHistoryRef.current = onOpenHistory
    onTabNavigateRef.current = onTabNavigate
  })

  const editorRef = useRef<Parameters<OnMount>[0] | null>(null)
  const disposables = useRef<{ dispose: () => void }[]>([])
  useEffect(() => () => disposables.current.forEach((d) => d.dispose()), [])

  const runAtCursor = () => {
    const editor = editorRef.current
    if (!editor) return
    const requests = parseRequests(editor.getValue())
    onRunRef.current(requestAtLine(requests, editor.getPosition()?.lineNumber ?? 1))
  }

  useImperativeHandle(ref, () => ({
    run: runAtCursor,
    focus: () => editorRef.current?.focus(),
    append: (text) => {
      const editor = editorRef.current
      const model = editor?.getModel()
      if (!editor || !model) return
      const end = model.getFullModelRange().getEndPosition()
      const separator = model.getValue() === "" ? "" : model.getValue().endsWith("\n") ? "\n" : "\n\n"
      editor.executeEdits("history", [
        { range: { startLineNumber: end.lineNumber, startColumn: end.column, endLineNumber: end.lineNumber, endColumn: end.column }, text: `${separator}${text}\n` },
      ])
      editor.revealLine(model.getLineCount())
      editor.focus()
    },
  }))

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor

    disposables.current.push(
      monaco.languages.registerCompletionItemProvider(CONSOLE_LANGUAGE, {
        triggerCharacters: ['"', "/", " ", ","],
        provideCompletionItems: (model: Monaco.editor.ITextModel, position: Monaco.Position) => {
          const result = complete(model.getValue(), position.lineNumber, position.column, schemaRef.current)
          const range = new monaco.Range(position.lineNumber, result.from, position.lineNumber, result.to)
          return {
            suggestions: result.items.map((item) => ({
              label: item.label,
              kind: completionKind(monaco, item.kind),
              insertText: item.insertText,
              detail: item.detail,
              range,
              sortText: `${String(item.rank).padStart(2, "0")}${item.label}`,
            })),
          }
        },
      }),
    )

    editor.addAction({
      id: "searchboard.run",
      label: "Run request",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: runAtCursor,
    })
    editor.addAction({
      id: "searchboard.history",
      label: "Search history",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyK],
      run: () => onHistoryRef.current(),
    })
    editor.addAction({
      id: "searchboard.nextTab",
      label: "Next console tab",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.PageDown],
      run: () => onTabNavigateRef.current(1),
    })
    editor.addAction({
      id: "searchboard.previousTab",
      label: "Previous console tab",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.PageUp],
      run: () => onTabNavigateRef.current(-1),
    })

    // Highlight the request the cursor is in, so it is clear what Run will send.
    const highlight = editor.createDecorationsCollection()
    const updateHighlight = () => {
      const request = requestAtLine(parseRequests(editor.getValue()), editor.getPosition()?.lineNumber ?? 1)
      highlight.set(
        request
          ? [
              {
                range: new monaco.Range(request.startLine, 1, request.endLine, 1),
                options: { isWholeLine: true, className: "devtools-active-request", linesDecorationsClassName: "devtools-active-gutter" },
              },
            ]
          : [],
      )
    }
    disposables.current.push(editor.onDidChangeCursorPosition(updateHighlight), editor.onDidChangeModelContent(updateHighlight))
    updateHighlight()
  }

  return (
    <Editor
      height="100%"
      language={CONSOLE_LANGUAGE}
      theme="vs-dark"
      value={value}
      beforeMount={() => void setupMonaco()}
      onMount={handleMount}
      onChange={(next) => onChange(next ?? "")}
      options={{
        minimap: { enabled: false },
        fontSize: 13,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        quickSuggestions: { other: true, strings: true, comments: false },
        suggestOnTriggerCharacters: true,
        wordWrap: "on",
        renderLineHighlight: "none",
        padding: { top: 8 },
      }}
    />
  )
}
