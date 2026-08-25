import type { Support } from '../fem/types'
import { DeleteButton, EditorCard, NumberInput } from './TablePrimitives'

export function SupportTable({ rows, onChange }: { rows: Support[]; onChange: (rows: Support[]) => void }) {
  const update = (index: number, patch: Partial<Support>) =>
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))

  return (
    <EditorCard title="支座" count={rows.length} onAdd={() => onChange([...rows, { nodeId: 1, type: 'fixed' }])}>
      <table className="input-table">
        <thead><tr><th>节点</th><th>类型</th><th /></tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td><NumberInput value={row.nodeId} step="1" onChange={(nodeId) => update(index, { nodeId })} /></td>
              <td>
                <select value={row.type} onChange={(event) => update(index, { type: event.target.value as Support['type'] })}>
                  <option value="fixed">固定 Fixed</option>
                  <option value="pinned">铰支 Pinned</option>
                  <option value="roller">水平滚动 Roller</option>
                </select>
              </td>
              <td><DeleteButton label={`删除节点 ${row.nodeId} 的支座`} onClick={() => onChange(rows.filter((_, i) => i !== index))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </EditorCard>
  )
}
