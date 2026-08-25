import { useEffect, useState } from 'react'
import type { FrameModel, SupportType } from '../fem/types'

export type NodeActionDialogState = { type: 'support' | 'load'; nodeId: number } | null

export function NodeActionDialog({
  state,
  model,
  onClose,
  onApplySupport,
  onApplyLoad,
}: {
  state: NodeActionDialogState
  model: FrameModel
  onClose: () => void
  onApplySupport: (nodeId: number, type: SupportType) => void
  onApplyLoad: (nodeId: number, fx: number, fy: number, moment: number) => void
}) {
  const existingSupport = state ? model.supports.find((support) => support.nodeId === state.nodeId) : undefined
  const existingLoads = state ? model.nodalLoads.filter((load) => load.nodeId === state.nodeId) : []
  const aggregate = existingLoads.reduce((sum, load) => ({ fx: sum.fx + load.fx, fy: sum.fy + load.fy, moment: sum.moment + load.moment }), { fx: 0, fy: 0, moment: 0 })
  const [supportType, setSupportType] = useState<SupportType>('fixed')
  const [loadValues, setLoadValues] = useState(aggregate)

  useEffect(() => {
    setSupportType(existingSupport?.type ?? 'fixed')
    setLoadValues(aggregate)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.type, state?.nodeId])

  if (!state) return null
  return (
    <div className="canvas-tool-dialog" role="dialog" aria-label={state.type === 'support' ? '支座设置' : '节点荷载设置'}>
      <div className="canvas-tool-dialog__head"><div><span>NODE {state.nodeId}</span><strong>{state.type === 'support' ? 'Support Type' : 'Node Load'}</strong></div><button type="button" onClick={onClose}>×</button></div>
      {state.type === 'support' ? <>
        <div className="support-choice">
          {(['fixed', 'pinned', 'roller'] as const).map((type) => <label key={type}><input type="radio" name="quick-support" checked={supportType === type} onChange={() => setSupportType(type)} /><span>{type === 'fixed' ? 'Fixed' : type === 'pinned' ? 'Pinned' : 'Roller'}</span></label>)}
        </div>
        <button className="dialog-apply" type="button" onClick={() => onApplySupport(state.nodeId, supportType)}>Apply Support</button>
      </> : <>
        <div className="dialog-field-grid">
          <label>Fx (kN)<input type="number" value={loadValues.fx} onChange={(event) => setLoadValues({ ...loadValues, fx: Number(event.target.value) })} /></label>
          <label>Fy (kN)<input type="number" value={loadValues.fy} onChange={(event) => setLoadValues({ ...loadValues, fy: Number(event.target.value) })} /></label>
          <label>M (kN·m)<input type="number" value={loadValues.moment} onChange={(event) => setLoadValues({ ...loadValues, moment: Number(event.target.value) })} /></label>
        </div>
        <p className="dialog-sign-note">+Fx → right · +Fy → up · +M ↺</p>
        <button className="dialog-apply" type="button" onClick={() => onApplyLoad(state.nodeId, loadValues.fx, loadValues.fy, loadValues.moment)}>Apply Load</button>
      </>}
    </div>
  )
}
