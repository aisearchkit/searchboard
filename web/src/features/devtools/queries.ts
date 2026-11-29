import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { HistoryEntry, ProxyResult, Schema } from "@/lib/types"

const SCHEMA_STALE_MS = 30_000

export const devtoolsKeys = {
  schema: (clusterId: string) => ["clusters", clusterId, "schema"] as const,
  history: (clusterId: string, query = "") => ["clusters", clusterId, "history", query] as const,
  historyAll: (clusterId: string) => ["clusters", clusterId, "history"] as const,
}

export interface ProxyRequestInput {
  method: string
  path: string
  body: string
  confirm: boolean
}

export function sendProxy(clusterId: string, input: ProxyRequestInput): Promise<ProxyResult> {
  return api<ProxyResult>(`/clusters/${clusterId}/proxy`, { method: "POST", body: JSON.stringify(input) })
}

/** Index schema for completion. It is optional: the editor works while it loads. */
export function useSchema(clusterId: string | null) {
  return useQuery({
    queryKey: devtoolsKeys.schema(clusterId ?? ""),
    queryFn: () => api<Schema>(`/clusters/${clusterId}/schema`),
    enabled: clusterId !== null,
    staleTime: SCHEMA_STALE_MS,
    retry: false,
  })
}

export function useHistory(clusterId: string | null, query: string) {
  return useQuery({
    queryKey: devtoolsKeys.history(clusterId ?? "", query),
    queryFn: () => {
      const params = new URLSearchParams({ limit: "100" })
      if (query.trim() !== "") params.set("q", query.trim())
      return api<HistoryEntry[]>(`/clusters/${clusterId}/devtools/history?${params}`)
    },
    enabled: clusterId !== null,
  })
}

export function useClearHistory(clusterId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<void>(`/clusters/${clusterId}/devtools/history`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: devtoolsKeys.historyAll(clusterId) }),
  })
}
