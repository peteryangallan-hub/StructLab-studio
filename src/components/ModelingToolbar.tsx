import type { ModelingTool } from '../modeling/types'

const tools: Array<{ value: ModelingTool; symbol: string; label: string }> = [
  { value: 'select', symbol: '↖', label: 'Select' },
  { value: 'node', symbol: '●', label: 'Node' },
  { value: 'member', symbol: '╱', label: 'Member' },
  { value: 'support', symbol: '△', label: 'Support' },
  { value: 'load', symbol: '↓', label: 'Load' },
]

export function ModelingToolbar({
  tool,
  memberStartNodeId,
  onToolChange,
  onFitView,
  onClearModel,
}: {
  tool: ModelingTool
  memberStartNodeId: number | null
  onToolChange: (tool: ModelingTool) => void
  onFitView: () => void
  onClearModel: () => void
}) {
  const instruction = tool === 'node'
    ? 'Click on the canvas to create a node.'
    : tool === 'member'
      ? memberStartNodeId === null ? 'Select the start node.' : `Start Node ${memberStartNodeId} · Select the end node.`
      : tool === 'support'
        ? 'Select a node to add or change its support.'
        : tool === 'load'
          ? 'Select a node to apply Fx, Fy and M.'
          : 'Select a node or member to inspect its properties.'

  return (
    <section className="modeling-toolbar" aria-label="建模工具栏">
      <div className="modeling-tools" role="toolbar" aria-label="建模工具">
        {tools.map((item) => <button
          type="button"
          key={item.value}
          className={tool === item.value ? 'active' : ''}
          aria-pressed={tool === item.value}
          onClick={() => onToolChange(item.value)}
        ><b>{item.symbol}</b><span>{item.label}</span></button>)}
      </div>
      <p><i />{instruction}<kbd>Esc</kbd></p>
      <div className="modeling-actions">
        <button type="button" onClick={onFitView}>⌗ Fit View</button>
        <button type="button" className="clear-model-button" onClick={onClearModel}>Clear Model</button>
      </div>
    </section>
  )
}
