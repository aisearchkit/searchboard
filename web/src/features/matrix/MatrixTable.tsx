import { useRef } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import type { IndexRow, MatrixSnapshot, ShardRef } from "@/lib/types"
import { HealthDot } from "./HealthBadge"
import { NodeHeader } from "./NodeHeader"
import { ShardChip } from "./ShardChip"
import type { ShardSelection } from "./queries"

interface MatrixTableProps {
  snapshot: MatrixSnapshot
  indices: IndexRow[]
  selected: ShardSelection | null
  onSelect: (selection: ShardSelection & { ref: ShardRef }) => void
}

const ROW_HEIGHT_ESTIMATE = 56
const ROW_OVERSCAN = 8
const INITIAL_VIEWPORT = { width: 1024, height: 640 }

export function MatrixTable({ snapshot, indices, selected, onSelect }: MatrixTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const rowVirtualizer = useVirtualizer({
    count: indices.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT_ESTIMATE,
    getItemKey: (index) => indices[index]?.name ?? index,
    overscan: ROW_OVERSCAN,
    initialRect: INITIAL_VIEWPORT,
  })

  if (indices.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No indices match the current filter.</p>
  }

  const virtualRows = rowVirtualizer.getVirtualItems()
  const firstRow = virtualRows[0]
  const lastRow = virtualRows[virtualRows.length - 1]
  const columnCount = snapshot.nodes.length + 2

  const isSelected = (index: string, ref: ShardRef) =>
    selected?.index === index && selected.shard === ref.shard && selected.primary === ref.primary

  const renderChips = (row: IndexRow, refs: ShardRef[]) =>
    refs.map((ref) => (
      <ShardChip
        key={`${ref.shard}-${ref.primary}-${ref.state}`}
        index={row.name}
        shard={ref}
        selected={isSelected(row.name, ref)}
        onSelect={() => onSelect({ index: row.name, shard: ref.shard, primary: ref.primary, ref })}
      />
    ))

  return (
    <div ref={scrollRef} className="max-h-[70vh] overflow-auto rounded-md border border-border">
      <table className="table-fixed border-separate border-spacing-0 text-sm" aria-rowcount={indices.length + 1}>
        <thead>
          <tr aria-rowindex={1}>
            <th className="sticky left-0 top-0 z-20 w-56 min-w-56 border-b border-r border-border bg-card p-2 text-left font-medium">
              Index ({indices.length})
            </th>
            {snapshot.nodes.map((node) => (
              <th key={node.id} className="sticky top-0 z-10 w-56 min-w-56 border-b border-border bg-card p-2 align-top">
                <NodeHeader node={node} />
              </th>
            ))}
            <th className="sticky top-0 z-10 w-56 min-w-56 border-b border-l border-border bg-card p-2 text-left font-medium">
              Unassigned
            </th>
          </tr>
        </thead>
        <tbody>
          {firstRow && firstRow.start > 0 && (
            <tr aria-hidden="true">
              <td colSpan={columnCount} className="border-0 p-0" style={{ height: firstRow.start }} />
            </tr>
          )}
          {virtualRows.map((virtualRow) => {
            const row = indices[virtualRow.index]
            return (
              <tr
                key={row.name}
                ref={rowVirtualizer.measureElement}
                data-index={virtualRow.index}
                aria-rowindex={virtualRow.index + 2}
                className="hover:bg-muted/40"
              >
                <th
                  scope="row"
                  className="sticky left-0 z-10 w-56 min-w-56 border-b border-r border-border bg-card p-2 text-left font-normal"
                >
                  <span className="flex items-center gap-2">
                    <HealthDot status={row.health} />
                    <span className="max-w-64 truncate" title={row.name}>
                      {row.name}
                    </span>
                  </span>
                </th>
                {snapshot.nodes.map((node) => (
                  <td key={node.id} className="w-56 min-w-56 border-b border-border p-2 align-top">
                    <div className="flex flex-wrap gap-1">{renderChips(row, row.cells[node.id] ?? [])}</div>
                  </td>
                ))}
                <td className="w-56 min-w-56 border-b border-l border-border p-2 align-top">
                  <div className="flex flex-wrap gap-1">{renderChips(row, row.unassigned)}</div>
                </td>
              </tr>
            )
          })}
          {lastRow && lastRow.end < rowVirtualizer.getTotalSize() && (
            <tr aria-hidden="true">
              <td
                colSpan={columnCount}
                className="border-0 p-0"
                style={{ height: rowVirtualizer.getTotalSize() - lastRow.end }}
              />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
