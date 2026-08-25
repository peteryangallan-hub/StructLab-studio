import type { NodalLoad, UniformLoad } from '../fem/types'
import { DeleteButton, EditorCard, NumberInput } from './TablePrimitives'

export function NodalLoadTable({ rows, onChange }: { rows: NodalLoad[]; onChange: (rows: NodalLoad[]) => void }) {
  const update = (index: number, patch: Partial<NodalLoad>) =>
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
  return (
    <EditorCard title="节点荷载" count={rows.length} onAdd={() => onChange([...rows, { nodeId: 1, fx: 0, fy: 0, moment: 0 }])}>
      <table className="input-table">
        <thead><tr><th>节点</th><th>Fx (kN)</th><th>Fy (kN)</th><th>M (kN·m)</th><th /></tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td><NumberInput value={row.nodeId} step="1" onChange={(nodeId) => update(index, { nodeId })} /></td>
              <td><NumberInput value={row.fx} onChange={(fx) => update(index, { fx })} /></td>
              <td><NumberInput value={row.fy} onChange={(fy) => update(index, { fy })} /></td>
              <td><NumberInput value={row.moment} onChange={(moment) => update(index, { moment })} /></td>
              <td><DeleteButton label={`删除节点 ${row.nodeId} 的荷载`} onClick={() => onChange(rows.filter((_, i) => i !== index))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </EditorCard>
  )
}

export function UniformLoadTable({ rows, onChange }: { rows: UniformLoad[]; onChange: (rows: UniformLoad[]) => void }) {
  const update = (index: number, patch: Partial<UniformLoad>) =>
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
  return (
    <EditorCard title="满跨均布荷载" count={rows.length} onAdd={() => onChange([...rows, { elementId: 1, q: -10 }])}>
      <table className="input-table">
        <thead><tr><th>杆件</th><th>q (kN/m)</th><th /></tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td><NumberInput value={row.elementId} step="1" onChange={(elementId) => update(index, { elementId })} /></td>
              <td><NumberInput value={row.q} onChange={(q) => update(index, { q })} /></td>
              <td><DeleteButton label={`删除杆件 ${row.elementId} 的均布荷载`} onClick={() => onChange(rows.filter((_, i) => i !== index))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sign-note">q 沿杆件局部 +y 为正；局部 +y 为局部 x（i → j）逆时针旋转 90°。</p>
    </EditorCard>
  )
}
