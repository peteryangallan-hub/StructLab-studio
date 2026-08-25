import type { FrameElement } from '../fem/types'
import { DeleteButton, EditorCard, NumberInput } from './TablePrimitives'

export function ElementTable({ rows, onChange }: { rows: FrameElement[]; onChange: (rows: FrameElement[]) => void }) {
  const update = (index: number, patch: Partial<FrameElement>) =>
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
  const nextId = Math.max(0, ...rows.map((row) => row.id)) + 1

  return (
    <EditorCard title="杆件" count={rows.length} onAdd={() => onChange([...rows, { id: nextId, startNode: 1, endNode: 2, E: 210e9, A: 0.02, I: 8e-5, releaseStartMoment: false, releaseEndMoment: false }])}>
      <table className="input-table input-table--wide">
        <thead><tr><th>ID</th><th>i</th><th>j</th><th>E (Pa)</th><th>A (m²)</th><th>I (m⁴)</th><th /></tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td><NumberInput value={row.id} step="1" onChange={(id) => update(index, { id })} /></td>
              <td><NumberInput value={row.startNode} step="1" onChange={(startNode) => update(index, { startNode })} /></td>
              <td><NumberInput value={row.endNode} step="1" onChange={(endNode) => update(index, { endNode })} /></td>
              <td className="cell-e"><NumberInput value={row.E} onChange={(E) => update(index, { E })} /></td>
              <td><NumberInput value={row.A} onChange={(A) => update(index, { A })} /></td>
              <td><NumberInput value={row.I} onChange={(I) => update(index, { I })} /></td>
              <td><DeleteButton label={`删除杆件 ${row.id}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </EditorCard>
  )
}
