import type { HistoryEntry } from "@/lib/types"
import { formatRequest } from "./console"

/** Rebuilds the editor text from the full request text stored by the API. */
export function historyToConsole(entry: Pick<HistoryEntry, "method" | "path" | "request">): string {
  const [, ...bodyLines] = entry.request.split(/\r?\n/)
  return formatRequest(entry.method, entry.path, bodyLines.join("\n"))
}
