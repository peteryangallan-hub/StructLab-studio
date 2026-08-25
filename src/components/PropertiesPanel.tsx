import { useEffect, useState } from 'react'
import type { AnalysisResult, FrameModel, SupportType } from '../fem/types'
import type { DefaultMemberProperties, SelectedObject } from '../modeling/types'

const NumericField = ({ label, value, onChange, unit }: { label: string; value: number; onChange: (value: number) => void; unit?: string }) => (
  <label className="property-field"><span>{label}{unit && <small>{unit}</small>}</span><input type="number" step="any" value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>
)

export function PropertiesPanel({
  model,
  result,
  selected,
  defaults,
  gridSize,
  snapEnabled,
  onDefaultsChange,
  onGridSizeChange,
  onSnapChange,
  onUpdateNode,
  onUpdateElement,
  onSetElementReleases,
  onSetSupport,
  onRemoveSupport,
  onSetLoad,
  onDeleteSelected,
}: {
  model: FrameModel
  result: AnalysisResult | null
  selected: SelectedObject
  defaults: DefaultMemberProperties
  gridSize: number
  snapEnabled: boolean
  onDefaultsChange: (values: DefaultMemberProperties) => void
  onGridSizeChange: (value: number) => void
  onSnapChange: (value: boolean) => void
  onUpdateNode: (nodeId: number, x: number, y: number) => void
  onUpdateElement: (elementId: number, values: DefaultMemberProperties, q: number) => void
  onSetElementReleases: (elementId: number, releaseStartMoment: boolean, releaseEndMoment: boolean) => void
  onSetSupport: (nodeId: number, type: SupportType) => void
  onRemoveSupport: (nodeId: number) => void
  onSetLoad: (nodeId: number, fx: number, fy: number, moment: number) => void
  onDeleteSelected: () => void
}) {
  const node = selected?.type === 'node' ? model.nodes.find((item) => item.id === selected.id) : undefined
  const element = selected?.type === 'element' ? model.elements.find((item) => item.id === selected.id) : undefined
  const support = node ? model.supports.find((item) => item.nodeId === node.id) : undefined
  const loads = node ? model.nodalLoads.filter((item) => item.nodeId === node.id) : []
  const load = loads.reduce((sum, item) => ({ fx: sum.fx + item.fx, fy: sum.fy + item.fy, moment: sum.moment + item.moment }), { fx: 0, fy: 0, moment: 0 })
  const elementQ = element ? model.uniformLoads.filter((item) => item.elementId === element.id).reduce((sum, item) => sum + item.q, 0) : 0
  const elementForce = element ? result?.elementEndForces.find((item) => item.elementId === element.id) : undefined

  const [nodeDraft, setNodeDraft] = useState({ x: node?.x ?? 0, y: node?.y ?? 0 })
  const [elementDraft, setElementDraft] = useState({ E: element?.E ?? defaults.E, A: element?.A ?? defaults.A, I: element?.I ?? defaults.I, q: elementQ })
  const [supportDraft, setSupportDraft] = useState<SupportType>(support?.type ?? 'fixed')
  const [loadDraft, setLoadDraft] = useState(load)

  useEffect(() => {
    setNodeDraft({ x: node?.x ?? 0, y: node?.y ?? 0 })
    setElementDraft({ E: element?.E ?? defaults.E, A: element?.A ?? defaults.A, I: element?.I ?? defaults.I, q: elementQ })
    setSupportDraft(support?.type ?? 'fixed')
    setLoadDraft(load)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.type, selected?.id, node?.x, node?.y, element?.E, element?.A, element?.I, elementQ])

  if (!node && !element) return (
    <aside className="properties-panel">
      <div className="properties-heading"><span>PROPERTIES</span><h2>Model Defaults</h2><p>Applied to newly created members</p></div>
      <div className="properties-content">
        <section><h3>Default Member</h3>
          <NumericField label="E" unit="Pa" value={defaults.E} onChange={(E) => onDefaultsChange({ ...defaults, E })} />
          <NumericField label="A" unit="m²" value={defaults.A} onChange={(A) => onDefaultsChange({ ...defaults, A })} />
          <NumericField label="I" unit="m⁴" value={defaults.I} onChange={(I) => onDefaultsChange({ ...defaults, I })} />
        </section>
        <section><h3>Canvas</h3>
          <label className="property-field"><span>Grid Size <small>m</small></span><select value={gridSize} onChange={(event) => onGridSizeChange(Number(event.target.value))}><option value="0.5">0.5</option><option value="1">1.0</option><option value="2">2.0</option></select></label>
          <label className="snap-switch"><span><strong>Grid Snap</strong><small>Round new nodes to grid</small></span><input type="checkbox" checked={snapEnabled} onChange={(event) => onSnapChange(event.target.checked)} /></label>
        </section>
      </div>
    </aside>
  )

  if (node) {
    const connectedCount = model.elements.filter((item) => item.startNode === node.id || item.endNode === node.id).length
    return <aside className="properties-panel">
      <div className="properties-heading"><span>NODE PROPERTIES</span><h2>Node {node.id}</h2><p>{connectedCount} connected member{connectedCount === 1 ? '' : 's'}</p></div>
      <div className="properties-content">
        <section><h3>Coordinates</h3><div className="property-pair"><NumericField label="X" unit="m" value={nodeDraft.x} onChange={(x) => setNodeDraft({ ...nodeDraft, x })} /><NumericField label="Y" unit="m" value={nodeDraft.y} onChange={(y) => setNodeDraft({ ...nodeDraft, y })} /></div><button className="property-apply" type="button" onClick={() => onUpdateNode(node.id, nodeDraft.x, nodeDraft.y)}>Apply Coordinates</button></section>
        <section><h3>Support</h3><label className="property-field"><span>Type</span><select value={supportDraft} onChange={(event) => setSupportDraft(event.target.value as SupportType)}><option value="fixed">Fixed</option><option value="pinned">Pinned</option><option value="roller">Roller</option></select></label><div className="property-actions"><button type="button" onClick={() => onSetSupport(node.id, supportDraft)}>{support ? 'Change' : 'Add'} Support</button>{support && <button type="button" className="secondary" onClick={() => onRemoveSupport(node.id)}>Remove</button>}</div></section>
        <section><h3>Nodal Load</h3><div className="property-triple"><NumericField label="Fx" unit="kN" value={loadDraft.fx} onChange={(fx) => setLoadDraft({ ...loadDraft, fx })} /><NumericField label="Fy" unit="kN" value={loadDraft.fy} onChange={(fy) => setLoadDraft({ ...loadDraft, fy })} /><NumericField label="M" unit="kN·m" value={loadDraft.moment} onChange={(moment) => setLoadDraft({ ...loadDraft, moment })} /></div><button className="property-apply" type="button" onClick={() => onSetLoad(node.id, loadDraft.fx, loadDraft.fy, loadDraft.moment)}>Apply Load</button></section>
        <button className="danger-button" type="button" onClick={onDeleteSelected}>Delete Node</button>
      </div>
    </aside>
  }

  const start = model.nodes.find((item) => item.id === element!.startNode)
  const end = model.nodes.find((item) => item.id === element!.endNode)
  const length = start && end ? Math.hypot(end.x - start.x, end.y - start.y) : 0
  return <aside className="properties-panel">
    <div className="properties-heading"><span>MEMBER PROPERTIES</span><h2>Element {element!.id}</h2><p>Node {element!.startNode} → Node {element!.endNode} · {length.toFixed(3)} m</p></div>
    <div className="properties-content">
      <section><h3>Material / Section</h3><NumericField label="E" unit="Pa" value={elementDraft.E} onChange={(E) => setElementDraft({ ...elementDraft, E })} /><NumericField label="A" unit="m²" value={elementDraft.A} onChange={(A) => setElementDraft({ ...elementDraft, A })} /><NumericField label="I" unit="m⁴" value={elementDraft.I} onChange={(I) => setElementDraft({ ...elementDraft, I })} /></section>
      <section><h3>Distributed Load</h3><NumericField label="q local-y" unit="kN/m" value={elementDraft.q} onChange={(q) => setElementDraft({ ...elementDraft, q })} /><p className="property-note">Full-span only · local +y is positive</p></section>
      <section className="release-controls"><h3>End Releases <span title="杆端弯矩释放表示该杆端不能传递弯矩，但仍可传递轴力和剪力。">?</span></h3>
        <label title="Moment release at the local i end: Mi = 0"><span><strong>Start / i end</strong><small>{element!.releaseStartMoment ? 'Moment Released' : 'Rigid'}</small></span><input type="checkbox" aria-label="Release Moment Mi" checked={element!.releaseStartMoment ?? false} onChange={(event) => onSetElementReleases(element!.id, event.target.checked, element!.releaseEndMoment ?? false)} /></label>
        {element!.releaseStartMoment && elementForce && <p>Mi = {(elementForce.M1 / 1000).toFixed(3)} kN·m</p>}
        <label title="Moment release at the local j end: Mj = 0"><span><strong>End / j end</strong><small>{element!.releaseEndMoment ? 'Moment Released' : 'Rigid'}</small></span><input type="checkbox" aria-label="Release Moment Mj" checked={element!.releaseEndMoment ?? false} onChange={(event) => onSetElementReleases(element!.id, element!.releaseStartMoment ?? false, event.target.checked)} /></label>
        {element!.releaseEndMoment && elementForce && <p>Mj = {(elementForce.M2 / 1000).toFixed(3)} kN·m</p>}
        <p className="property-note">Moment release: M = 0. Axial force and shear remain transferable.</p>
      </section>
      <button className="property-apply" type="button" onClick={() => onUpdateElement(element!.id, { E: elementDraft.E, A: elementDraft.A, I: elementDraft.I }, elementDraft.q)}>Apply Member</button>
      <button className="danger-button" type="button" onClick={onDeleteSelected}>Delete Element</button>
    </div>
  </aside>
}
