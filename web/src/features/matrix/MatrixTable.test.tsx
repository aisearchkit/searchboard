import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { IndexRow, MatrixSnapshot } from "@/lib/types"
import { MatrixTable } from "./MatrixTable"

function makeSnapshot(): MatrixSnapshot {
  return {
    cluster: {
      id: "test",
      name: "Test cluster",
      url: "https://cluster.invalid",
      username: "test",
      env: "dev",
      insecure_skip_verify: false,
      created_at: "2026-01-01T00:00:00.000Z",
    },
    version: "elasticsearch 8.17.0",
    generated_at: "2026-01-01T00:00:00.000Z",
    health: {
      cluster_name: "test",
      status: "green",
      number_of_nodes: 1,
      number_of_data_nodes: 1,
      active_primary_shards: 1,
      active_shards: 1,
      relocating_shards: 0,
      initializing_shards: 0,
      unassigned_shards: 0,
    },
    nodes: [{ id: "node-1", name: "node-1", ip: "127.0.0.1", roles: "data", is_master: true }],
    indices: [],
  }
}

function makeRows(count: number): IndexRow[] {
  return Array.from({ length: count }, (_, index) => ({
    name: `index-${String(index).padStart(4, "0")}`,
    health: "green",
    cells: { "node-1": [{ shard: 0, primary: true, state: "STARTED" }] },
    unassigned: [],
  }))
}

describe("MatrixTable", () => {
  it("renders a bounded visible window for a large index list", () => {
    const html = renderToStaticMarkup(
      <MatrixTable snapshot={{ ...makeSnapshot(), indices: makeRows(1000) }} indices={makeRows(1000)} selected={null} onSelect={vi.fn()} />,
    )
    const renderedRows = html.match(/aria-rowindex="\d+"/g) ?? []

    expect(html).toContain('aria-rowcount="1001"')
    expect(renderedRows.length).toBeGreaterThan(0)
    expect(renderedRows.length).toBeLessThan(40)
    expect(html).toContain("index-0000")
    expect(html).not.toContain("index-0999")
  })

  it("renders an empty state when no indices match", () => {
    const html = renderToStaticMarkup(
      <MatrixTable snapshot={makeSnapshot()} indices={[]} selected={null} onSelect={vi.fn()} />,
    )
    expect(html).toContain("No indices match the current filter.")
  })
})
