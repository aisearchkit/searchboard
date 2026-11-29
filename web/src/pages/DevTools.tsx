import { useMemo, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, Clock3, Download, History, Play, Plus, RotateCcw, Search, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AddClusterForm } from "@/features/matrix/AddClusterForm"
import { useClusters } from "@/features/matrix/queries"
import { ConsoleEditor, type ConsoleEditorHandle } from "@/features/devtools/ConsoleEditor"
import { bodyForSending, type ConsoleRequest } from "@/features/devtools/console"
import { historyToConsole } from "@/features/devtools/history"
import { useClearHistory, useHistory, useSchema, sendProxy, devtoolsKeys } from "@/features/devtools/queries"
import { useDevTools } from "@/features/devtools/store"
import { chartFrom, prettyJSON, tableFrom, toCSV } from "@/features/devtools/results"
import { ApiError } from "@/lib/api"
import type { ConfirmationRequired, HistoryEntry, ProxyResult, RiskLevel } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useWorkspace } from "@/stores/workspace"

type ResultView = "json" | "table" | "chart"

function isConfirmationRequired(value: unknown): value is ConfirmationRequired {
  return typeof value === "object" && value !== null && "risk" in value && "reason" in value
}

function riskLabel(risk: RiskLevel) {
  if (risk === "dangerous") return "Dangerous"
  if (risk === "write") return "Write"
  return "Read only"
}

function statusClass(status: number) {
  if (status >= 200 && status < 300) return "text-emerald-400"
  if (status >= 400) return "text-red-400"
  return "text-amber-400"
}

export default function DevTools() {
  const queryClient = useQueryClient()
  const { clusterId, setCluster } = useWorkspace()
  const clusters = useClusters()
  const tabs = useDevTools((state) => state.tabs)
  const activeId = useDevTools((state) => state.activeId)
  const addTab = useDevTools((state) => state.addTab)
  const closeTab = useDevTools((state) => state.closeTab)
  const setActive = useDevTools((state) => state.setActive)
  const setText = useDevTools((state) => state.setText)
  const rename = useDevTools((state) => state.rename)
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0]
  const activeCluster = clusters.data?.find((cluster) => cluster.id === clusterId) ?? clusters.data?.[0] ?? null
  const schema = useSchema(activeCluster?.id ?? null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historySearch, setHistorySearch] = useState("")
  const history = useHistory(activeCluster?.id ?? null, historySearch)
  const clearHistory = useClearHistory(activeCluster?.id ?? "")
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<ProxyResult | null>(null)
  const [resultRequest, setResultRequest] = useState<ConsoleRequest | null>(null)
  const [resultView, setResultView] = useState<ResultView>("json")
  const [requestError, setRequestError] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const editorRef = useRef<ConsoleEditorHandle>(null)

  const parsed = useMemo(() => (result ? prettyJSON(result.body) : null), [result])
  const table = useMemo(() => (parsed?.isJSON ? tableFrom(parsed.value) : null), [parsed])
  const chart = useMemo(() => (parsed?.isJSON ? chartFrom(parsed.value) : null), [parsed])

  const execute = async (request: ConsoleRequest, confirm = false) => {
    if (!activeCluster) return
    setRunning(true)
    setRequestError(null)
    try {
      const answer = await sendProxy(activeCluster.id, {
        method: request.method,
        path: request.path,
        body: bodyForSending(request),
        confirm,
      })
      setResult(answer)
      setResultRequest(request)
      setResultView("json")
      await queryClient.invalidateQueries({ queryKey: devtoolsKeys.historyAll(activeCluster.id) })
    } catch (error) {
      if (error instanceof ApiError && error.status === 428 && isConfirmationRequired(error.body)) {
        const warning = error.body
        const approved = window.confirm(
          `${riskLabel(warning.risk)} request on ${activeCluster.name}\n\n${warning.reason}\n\nRequest: ${request.method} ${request.path}\n\nContinue?`,
        )
        if (approved) {
          await execute(request, true)
          return
        }
        setRequestError("Request cancelled. Nothing was sent to the cluster.")
      } else {
        setRequestError(error instanceof Error ? error.message : "Request failed")
      }
    } finally {
      setRunning(false)
    }
  }

  const runRequest = (request: ConsoleRequest | null) => {
    if (!request) {
      setRequestError("Place the cursor inside a request before running it.")
      return
    }
    if (!activeCluster) {
      setRequestError("Connect and select a cluster before running requests.")
      return
    }
    void execute(request)
  }

  const restoreHistory = (entry: HistoryEntry) => {
    const text = historyToConsole(entry)
    addTab(text)
    setHistoryOpen(false)
    toast.success("Request restored in a new tab")
  }

  const exportCSV = () => {
    if (!table) return
    const blob = new Blob([toCSV(table)], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `searchboard-${resultRequest?.path.replace(/[^a-z0-9_-]+/gi, "-") || "result"}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  if (clusters.isPending) return <p className="text-sm text-muted-foreground">Loading clusters...</p>
  if (clusters.isError) return <p className="text-sm text-red-400" role="alert">Could not load clusters: {clusters.error.message}</p>

  if (clusters.data.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">DevTools Pro</h1>
        <p className="text-sm text-muted-foreground">Connect an Elasticsearch or OpenSearch cluster to start using the console.</p>
        <AddClusterForm onCreated={(id) => setCluster(id)} />
      </div>
    )
  }

  return (
    <div className={cn("flex min-h-[calc(100vh-3rem)] flex-col gap-3", activeCluster?.env === "prod" && "rounded-lg border-2 border-red-500/70 p-3")}>
      <header className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-xl font-semibold">DevTools Pro</h1>
          <p className="text-xs text-muted-foreground">Elasticsearch & OpenSearch console</p>
        </div>
        <select
          aria-label="Cluster"
          className="h-9 max-w-64 rounded-md border border-border bg-background px-2 text-sm"
          value={activeCluster?.id ?? ""}
          onChange={(event) => {
            setCluster(event.target.value)
            setResult(null)
            setRequestError(null)
          }}
        >
          {clusters.data.map((cluster) => (
            <option key={cluster.id} value={cluster.id}>{cluster.name} ({cluster.env})</option>
          ))}
        </select>
        {activeCluster?.env === "prod" && (
          <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-1 text-xs font-bold text-white">
            <AlertTriangle className="size-3" /> PROD
          </span>
        )}
        <Button variant="outline" size="sm" onClick={() => setHistoryOpen((open) => !open)}>
          <History className="size-4" /> History
        </Button>
      </header>

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex min-h-10 items-center gap-1 overflow-x-auto border-b border-border bg-muted/40 px-2">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className={cn("group flex h-9 shrink-0 items-center gap-1 border-b-2 px-2 text-sm", tab.id === activeId ? "border-primary bg-background font-medium" : "border-transparent text-muted-foreground")}
            >
              {renamingId === tab.id ? (
                <Input
                  autoFocus
                  className="h-7 w-32 px-1"
                  value={renameValue}
                  onChange={(event) => setRenameValue(event.target.value)}
                  onBlur={() => {
                    rename(tab.id, renameValue)
                    setRenamingId(null)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      rename(tab.id, renameValue)
                      setRenamingId(null)
                    }
                    if (event.key === "Escape") setRenamingId(null)
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="max-w-40 truncate"
                  onClick={() => setActive(tab.id)}
                  onDoubleClick={() => {
                    setActive(tab.id)
                    setRenameValue(tab.title)
                    setRenamingId(tab.id)
                  }}
                  title="Double-click to rename"
                >
                  {tab.title}
                </button>
              )}
              <button
                type="button"
                aria-label={`Close ${tab.title}`}
                className="rounded p-0.5 opacity-60 hover:bg-muted hover:opacity-100"
                onClick={() => closeTab(tab.id)}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
          <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label="New console tab" onClick={() => addTab()}>
            <Plus className="size-4" />
          </Button>
          <span className="ml-auto hidden pr-2 text-[11px] text-muted-foreground md:inline">Double-click to rename · Ctrl/Cmd+Enter run · Ctrl/Cmd+K history · Ctrl/Cmd+PageUp/PageDown switch tabs</span>
        </div>

        <div className="flex min-h-[360px] flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Button size="sm" onClick={() => editorRef.current?.run()} disabled={running}>
              <Play className="size-3.5" /> {running ? "Running..." : "Run"}
            </Button>
            <span className="text-xs text-muted-foreground">
              {schema.isFetching ? "Loading index schema..." : schema.data ? `${schema.data.indices.length} indices available for completion` : "Schema completion unavailable"}
              {schema.data?.truncated ? " · schema truncated" : ""}
            </span>
            {schema.isError && <span className="text-xs text-amber-500">Schema could not be loaded</span>}
          </div>
          <div className="min-h-[320px] flex-1 bg-[#1e1e1e]">
            {activeTab && (
              <ConsoleEditor
                ref={editorRef}
                value={activeTab.text}
                onChange={(value) => setText(activeTab.id, value)}
                schema={schema.data}
                onRun={runRequest}
                onOpenHistory={() => setHistoryOpen(true)}
                onTabNavigate={(direction) => {
                  const currentIndex = tabs.findIndex((tab) => tab.id === activeTab.id)
                  const nextIndex = (currentIndex + direction + tabs.length) % tabs.length
                  setActive(tabs[nextIndex].id)
                }}
              />
            )}
          </div>
        </div>
      </section>

      {requestError && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-red-500/40 bg-red-500/5 px-3 py-2 text-sm text-red-400" role="alert">
          <span>{requestError}</span>
          <button type="button" aria-label="Dismiss error" onClick={() => setRequestError(null)}><X className="size-4" /></button>
        </div>
      )}

      <section className="flex min-h-[240px] flex-col overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-2">
          <strong className="mr-auto text-sm">Response</strong>
          {result && (
            <>
              <span className={cn("text-xs font-semibold", statusClass(result.status))}>{result.status}</span>
              <span className="text-xs text-muted-foreground">{result.duration_ms} ms</span>
              <span className="rounded bg-muted px-2 py-0.5 text-xs">{riskLabel(result.risk)}</span>
              <span className="hidden max-w-64 truncate text-xs text-muted-foreground md:inline">{resultRequest?.method} {resultRequest?.path}</span>
            </>
          )}
        </div>
        {!result ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
            Run a request to inspect its response.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 border-b border-border px-2 py-1">
              {(["json", "table", "chart"] as const).map((view) => (
                <Button key={view} size="sm" variant={resultView === view ? "outline" : "ghost"} onClick={() => setResultView(view)} disabled={view === "table" ? !table : view === "chart" ? !chart : false}>
                  {view.toUpperCase()}
                </Button>
              ))}
              {table && <Button className="ml-auto" size="sm" variant="ghost" onClick={exportCSV}><Download className="size-3.5" /> CSV</Button>}
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-3">
              {resultView === "json" && (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-5">{parsed?.text ?? result.body}</pre>
              )}
              {resultView === "table" && table && (
                <div className="overflow-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead><tr>{table.columns.map((column) => <th key={column} className="sticky top-0 border-b border-border bg-muted px-2 py-2 font-semibold">{column}</th>)}</tr></thead>
                    <tbody>
                      {table.rows.map((row, index) => (
                        <tr key={index} className="hover:bg-muted/40">
                          {table.columns.map((column) => <td key={column} className="max-w-80 border-b border-border/60 px-2 py-1.5 align-top">{String(row[column] ?? "")}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {resultView === "chart" && chart && (
                <div className="grid max-w-3xl gap-3">
                  <h3 className="text-sm font-medium">{chart.title}</h3>
                  {chart.bars.map((bar) => {
                    const max = Math.max(...chart.bars.map((item) => item.value), 1)
                    return (
                      <div key={bar.label} className="grid grid-cols-[minmax(5rem,12rem)_1fr_4rem] items-center gap-3 text-xs">
                        <span className="truncate" title={bar.label}>{bar.label}</span>
                        <div className="h-3 overflow-hidden rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${(bar.value / max) * 100}%` }} /></div>
                        <span className="text-right tabular-nums">{bar.value.toLocaleString()}</span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {historyOpen && (
        <section className="rounded-lg border border-border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
            <History className="size-4" />
            <strong className="mr-auto text-sm">Request history</strong>
            <Button size="sm" variant="outline" disabled={clearHistory.isPending || !history.data?.length} onClick={() => {
              if (window.confirm("Clear all saved request history for this cluster? History may contain sensitive request bodies.")) {
                clearHistory.mutate(undefined, { onSuccess: () => toast.success("History cleared"), onError: (error) => toast.error(error.message) })
              }
            }}>Clear history</Button>
            <Button size="icon" variant="ghost" className="size-8" aria-label="Close history" onClick={() => setHistoryOpen(false)}><X className="size-4" /></Button>
          </div>
          <div className="flex items-center gap-2 border-b border-border p-3">
            <Search className="size-4 text-muted-foreground" />
            <Input value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="Search method, path, or request body" aria-label="Search request history" />
          </div>
          {history.isPending ? (
            <p className="p-4 text-sm text-muted-foreground">Loading history...</p>
          ) : history.isError ? (
            <p className="p-4 text-sm text-red-400">Could not load history: {history.error.message}</p>
          ) : history.data.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No matching requests. Only successfully executed requests are saved.</p>
          ) : (
            <div className="max-h-72 divide-y divide-border overflow-auto">
              {history.data.map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-center gap-3 p-3 text-xs">
                  <span className="font-semibold">{entry.method}</span>
                  <code className="min-w-0 flex-1 truncate">{entry.path}</code>
                  <span className={statusClass(entry.status)}>{entry.status}</span>
                  <span className="text-muted-foreground">{entry.duration_ms} ms</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground"><Clock3 className="size-3" />{new Date(entry.created_at).toLocaleString()}</span>
                  <Button size="sm" variant="outline" onClick={() => restoreHistory(entry)}><RotateCcw className="size-3" /> Restore</Button>
                </div>
              ))}
            </div>
          )}
          <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">History is stored locally on the Searchboard server and may contain sensitive request bodies. Clear it when no longer needed.</p>
        </section>
      )}
    </div>
  )
}
