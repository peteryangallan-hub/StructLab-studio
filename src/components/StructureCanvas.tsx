import { useState, type MouseEvent } from 'react'
import type { AnalysisResult, FrameModel, SupportType } from '../fem/types'
import type { ModelingTool, SelectedObject } from '../modeling/types'
import { getGridCoordinates, modelToScreen, screenToModel, snapPoint, type ModelPoint, type ScreenPoint, type ViewBounds } from '../utils/coordinates'
import { getMaximumElementDisplacement, sampleElementDeformation } from '../utils/deformationGeometry'
import { InternalForceDiagram } from './InternalForceDiagram'
import type { ResultViewMode } from './ResultModeSelector'

const WIDTH = 900
const HEIGHT = 520
const PADDING = 48

function SupportSymbol({ point, type }: { point: ScreenPoint; type: SupportType }) {
  const { x, y } = point
  if (type === 'fixed') return <g className="support-symbol"><line x1={x - 18} y1={y + 12} x2={x + 18} y2={y + 12} />{[-14, -7, 0, 7, 14].map((offset) => <line key={offset} x1={x + offset - 5} y1={y + 20} x2={x + offset + 1} y2={y + 12} />)}</g>
  return <g className="support-symbol"><path d={`M ${x} ${y + 5} L ${x - 15} ${y + 26} L ${x + 15} ${y + 26} Z`} />{type === 'roller' && <><circle cx={x - 8} cy={y + 31} r="3.5" /><circle cx={x + 8} cy={y + 31} r="3.5" /><line x1={x - 19} y1={y + 37} x2={x + 19} y2={y + 37} /></>}{type === 'pinned' && <line x1={x - 20} y1={y + 27} x2={x + 20} y2={y + 27} />}</g>
}

export function StructureCanvas({
  model,
  result,
  deformationScale,
  mode,
  diagramScale,
  viewBounds,
  gridSize,
  snapEnabled,
  modelingTool,
  selectedObject,
  memberStartNodeId,
  onCreateNode,
  onNodeInteract,
  onElementInteract,
  onDuplicateNode,
}: {
  model: FrameModel
  result: AnalysisResult | null
  deformationScale: 'auto' | number
  mode: ResultViewMode
  diagramScale: 'auto' | number
  viewBounds: ViewBounds
  gridSize: number
  snapEnabled: boolean
  modelingTool: ModelingTool
  selectedObject: SelectedObject
  memberStartNodeId: number | null
  onCreateNode: (point: ModelPoint) => void
  onNodeInteract: (nodeId: number) => void
  onElementInteract: (elementId: number) => void
  onDuplicateNode: (nodeId: number) => void
}) {
  const [cursor, setCursor] = useState<ScreenPoint | null>(null)
  const [hoveredNodeId, setHoveredNodeId] = useState<number | null>(null)
  const [hoveredElementId, setHoveredElementId] = useState<number | null>(null)
  const toScreen = (x: number, y: number) => modelToScreen({ x, y }, viewBounds, WIDTH, HEIGHT, PADDING)
  const nodeById = new Map(model.nodes.map((node) => [node.id, node]))
  const span = Math.max(viewBounds.maxX - viewBounds.minX, viewBounds.maxY - viewBounds.minY, 1)
  const maxDisplacement = result ? getMaximumElementDisplacement(model, result, 32) : 0
  const autoMultiplier = maxDisplacement > 0 ? Math.min(1e6, Math.max(1, (span * 0.08) / maxDisplacement)) : 1
  const multiplier = deformationScale === 'auto' ? autoMultiplier : deformationScale
  const grid = getGridCoordinates(viewBounds, gridSize)
  const memberStart = memberStartNodeId === null ? undefined : nodeById.get(memberStartNodeId)

  const eventToScreen = (event: MouseEvent<SVGElement>): ScreenPoint => {
    const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect()
    return { x: ((event.clientX - rect.left) * WIDTH) / rect.width, y: ((event.clientY - rect.top) * HEIGHT) / rect.height }
  }

  const handleBackgroundClick = (event: MouseEvent<SVGRectElement>) => {
    if (modelingTool !== 'node' || mode !== 'structure') return
    const screenPoint = eventToScreen(event)
    const closeNode = model.nodes.find((node) => {
      const point = toScreen(node.x, node.y)
      return Math.hypot(point.x - screenPoint.x, point.y - screenPoint.y) <= 12
    })
    if (closeNode) {
      onDuplicateNode(closeNode.id)
      return
    }
    const modelPoint = screenToModel(screenPoint, viewBounds, WIDTH, HEIGHT, PADDING)
    onCreateNode(snapEnabled ? snapPoint(modelPoint, gridSize) : modelPoint)
  }

  return (
    <svg className={`structure-svg modeling-tool-${modelingTool} mode-${mode}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="二维刚架交互建模与分析画布">
      <defs>
        <marker id="load-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" /></marker>
      </defs>
      <rect className="canvas-background" width={WIDTH} height={HEIGHT} />
      <g className="model-grid" pointerEvents="none">
        {grid.xs.map((x) => { const p1 = toScreen(x, viewBounds.minY); const p2 = toScreen(x, viewBounds.maxY); return <line key={`x-${x}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} /> })}
        {grid.ys.map((y) => { const p1 = toScreen(viewBounds.minX, y); const p2 = toScreen(viewBounds.maxX, y); return <line key={`y-${y}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} /> })}
      </g>
      <rect
        className="canvas-hit-background"
        width={WIDTH} height={HEIGHT}
        onClick={handleBackgroundClick}
        onMouseMove={(event) => setCursor(eventToScreen(event))}
        onMouseLeave={() => setCursor(null)}
      />

      <g className="undeformed-elements">
        {model.elements.map((element) => {
          const start = nodeById.get(element.startNode); const end = nodeById.get(element.endNode)
          if (!start || !end) return null
          const p1 = toScreen(start.x, start.y); const p2 = toScreen(end.x, end.y)
          const selected = selectedObject?.type === 'element' && selectedObject.id === element.id
          return <line key={element.id} className={selected ? 'selected-element' : hoveredElementId === element.id ? 'hovered-element' : ''} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} />
        })}
      </g>

      <g className="member-releases">{model.elements.flatMap((element) => {
        const start = nodeById.get(element.startNode); const end = nodeById.get(element.endNode)
        if (!start || !end) return []
        const p1 = toScreen(start.x, start.y); const p2 = toScreen(end.x, end.y)
        const length = Math.hypot(p2.x - p1.x, p2.y - p1.y)
        if (length <= 1e-9) return []
        const tangent = { x: (p2.x - p1.x) / length, y: (p2.y - p1.y) / length }
        const inset = 24
        const symbols = []
        if (element.releaseStartMoment) symbols.push({ end: 'i', moment: 'Mi', x: p1.x + tangent.x * inset, y: p1.y + tangent.y * inset })
        if (element.releaseEndMoment) symbols.push({ end: 'j', moment: 'Mj', x: p2.x - tangent.x * inset, y: p2.y - tangent.y * inset })
        return symbols.map((symbol) => <circle
          key={`${element.id}-${symbol.end}`}
          className="member-release-symbol"
          cx={symbol.x} cy={symbol.y} r="7.5"
          pointerEvents={modelingTool === 'select' ? 'all' : 'none'}
          onClick={(event) => { event.stopPropagation(); onElementInteract(element.id) }}
        ><title>{`Moment Release · Element ${element.id} · ${symbol.end}-end · ${symbol.moment} = 0`}</title></circle>)
      })}</g>

      {result && mode === 'deformation' && <g className="deformed-elements">{model.elements.map((element) => {
        const points = sampleElementDeformation(model, result, element.id, 32, multiplier).map((point) => toScreen(point.x, point.y))
        if (points.length === 0) return null
        return <polyline key={element.id} points={points.map((point) => `${point.x},${point.y}`).join(' ')} />
      })}</g>}

      {mode === 'structure' && <g className="element-selection-targets">{model.elements.map((element) => {
        const start = nodeById.get(element.startNode); const end = nodeById.get(element.endNode)
        if (!start || !end) return null
        const p1 = toScreen(start.x, start.y); const p2 = toScreen(end.x, end.y)
        return <line key={element.id} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
          onMouseEnter={() => setHoveredElementId(element.id)} onMouseLeave={() => setHoveredElementId(null)}
          onClick={(event) => { event.stopPropagation(); if (modelingTool === 'select') onElementInteract(element.id) }} />
      })}</g>}

      {memberStart && cursor && modelingTool === 'member' && mode === 'structure' && <line className="member-preview" x1={toScreen(memberStart.x, memberStart.y).x} y1={toScreen(memberStart.x, memberStart.y).y} x2={cursor.x} y2={cursor.y} />}

      <g className="element-labels">{model.elements.map((element) => {
        const start = nodeById.get(element.startNode); const end = nodeById.get(element.endNode)
        if (!start || !end) return null
        const p1 = toScreen(start.x, start.y); const p2 = toScreen(end.x, end.y)
        return <g key={element.id} transform={`translate(${(p1.x + p2.x) / 2}, ${(p1.y + p2.y) / 2})`}><rect x="-15" y="-13" width="30" height="21" rx="5" /><text y="2">E{element.id}</text></g>
      })}</g>

      {mode === 'structure' && <g className="uniform-loads">{model.uniformLoads.map((load, loadIndex) => {
        if (Math.abs(load.q) < 1e-12) return null
        const element = model.elements.find((item) => item.id === load.elementId); const start = element && nodeById.get(element.startNode); const end = element && nodeById.get(element.endNode)
        if (!start || !end) return null
        const length = Math.hypot(end.x - start.x, end.y - start.y); if (length <= 1e-12) return null
        const s = (end.y - start.y) / length; const c = (end.x - start.x) / length; const direction = { x: Math.sign(load.q) * -s, y: Math.sign(load.q) * -c }
        return <g key={`${load.elementId}-${loadIndex}`}>{Array.from({ length: 9 }, (_, index) => (index + 0.5) / 9).map((t) => { const point = toScreen(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t); return <line key={t} x1={point.x - direction.x * 34} y1={point.y - direction.y * 34} x2={point.x} y2={point.y} markerEnd="url(#load-arrow)" /> })}<text x={(toScreen(start.x, start.y).x + toScreen(end.x, end.y).x) / 2} y={(toScreen(start.x, start.y).y + toScreen(end.x, end.y).y) / 2 - direction.y * 45}>q = {load.q} kN/m</text></g>
      })}</g>}

      {mode === 'structure' && <g className="nodal-loads">{model.nodalLoads.map((load, index) => {
        const node = nodeById.get(load.nodeId); if (!node) return null; const p = toScreen(node.x, node.y)
        return <g key={`${load.nodeId}-${index}`}>{Math.abs(load.fx) > 1e-12 && <><line x1={p.x - Math.sign(load.fx) * 54} y1={p.y} x2={p.x - Math.sign(load.fx) * 6} y2={p.y} markerEnd="url(#load-arrow)" /><text x={p.x - Math.sign(load.fx) * 58} y={p.y - 9} textAnchor={load.fx > 0 ? 'end' : 'start'}>{load.fx} kN</text></>}{Math.abs(load.fy) > 1e-12 && <><line x1={p.x} y1={p.y + Math.sign(load.fy) * 54} x2={p.x} y2={p.y + Math.sign(load.fy) * 6} markerEnd="url(#load-arrow)" /><text x={p.x + 9} y={p.y + Math.sign(load.fy) * 52}>{load.fy} kN</text></>}{Math.abs(load.moment) > 1e-12 && <><path d={`M ${p.x - 25} ${p.y - 5} A 27 27 0 1 ${load.moment > 0 ? 1 : 0} ${p.x + 20} ${p.y - 18}`} markerEnd="url(#load-arrow)" /><text x={p.x + 29} y={p.y - 25}>{load.moment} kN·m</text></>}</g>
      })}</g>}

      {result && (mode === 'axial' || mode === 'shear' || mode === 'moment') && <InternalForceDiagram model={model} result={result} mode={mode} toScreen={toScreen} diagramScale={diagramScale} selectedElementId={selectedObject?.type === 'element' ? selectedObject.id : null} onSelectElement={onElementInteract} width={WIDTH} height={HEIGHT} />}

      <g>{model.supports.map((support, index) => { const node = nodeById.get(support.nodeId); return node ? <SupportSymbol key={`${support.nodeId}-${index}`} point={toScreen(node.x, node.y)} type={support.type} /> : null })}</g>

      <g className="nodes">{model.nodes.map((node) => {
        const point = toScreen(node.x, node.y)
        const selected = selectedObject?.type === 'node' && selectedObject.id === node.id
        const start = memberStartNodeId === node.id
        return <g key={node.id} className={`${selected ? 'selected-node' : ''} ${hoveredNodeId === node.id ? 'hovered-node' : ''} ${start ? 'member-start-node' : ''}`}>
          <circle className="node-visual" cx={point.x} cy={point.y} r="6" /><text x={point.x + 11} y={point.y - 11}>N{node.id}</text>
          {mode === 'structure' && <circle className="node-hit-target" cx={point.x} cy={point.y} r="14" onMouseEnter={() => setHoveredNodeId(node.id)} onMouseLeave={() => setHoveredNodeId(null)} onClick={(event) => { event.stopPropagation(); onNodeInteract(node.id) }} />}
        </g>
      })}</g>

      {model.nodes.length === 0 && <g className="canvas-empty-message"><circle cx={WIDTH / 2} cy={HEIGHT / 2 - 22} r="16" /><text x={WIDTH / 2} y={HEIGHT / 2 + 20}>Choose Node, then click the canvas to begin.</text></g>}

      <g className="canvas-legend" transform="translate(24, 22)"><rect width="210" height={result && mode === 'deformation' ? 64 : 42} rx="8" /><line x1="14" y1="20" x2="43" y2="20" className="legend-original" /><text x="52" y="24">原结构</text>{result && mode === 'deformation' && <><line x1="14" y1="43" x2="43" y2="43" className="legend-deformed" /><text x="52" y="47">变形示意 ×{multiplier >= 1000 ? multiplier.toExponential(2) : multiplier.toFixed(1)}</text></>}</g>
    </svg>
  )
}
