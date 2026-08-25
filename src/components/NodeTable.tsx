import type { FrameNode } from '../fem/types'
import { DeleteButton, EditorCard, NumberInput } from './TablePrimitives'

export function NodeTable({ rows, onChange }: { rows: FrameNode[]; onChange: (rows: FrameNode[]) => void }) {
  const update = (index: number, patch: Partial<FrameNode>) =>
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))

  return (
    <EditorCard
      title="节点"
      count={rows.length}
      onAdd={() => onChange([...rows, { id: Math.max(0, ...rows.map((row) => row.id)) + 1, x: 0, y: 0 }])}
    >
      <table className="input-table">
        <thead><tr><th>ID</th><th>X (m)</th><th>Y (m)</th><th /></tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td><NumberInput value={row.id} step="1" onChange={(id) => update(index, { id })} /></td>
              <td><NumberInput value={row.x} onChange={(x) => update(index, { x })} /></td>
              <td><NumberInput value={row.y} onChange={(y) => update(index, { y })} /></td>
              <td><DeleteButton label={`删除节点 ${row.id}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </EditorCard>
  )
}
