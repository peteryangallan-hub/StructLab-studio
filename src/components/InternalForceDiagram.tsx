import { useState, type MouseEvent } from 'react'
import { sampleSectionForces, type SectionForcePoint } from '../fem/sectionForces'
import type { AnalysisResult, FrameModel } from '../fem/types'
import { getDiagramOffsetDirection, getScreenLocalNormal } from '../utils/diagramGeometry'
import type { ResultViewMode } from './ResultModeSelector'

type Point = { x: number; y: number }
type DiagramMode = Extract<ResultViewMode, 'axial' | 'shear' | 'moment'>

interface TooltipState {
  x: number
  y: number
  elementId: number
  point: SectionForcePoint
}

const valueKey = (mode: DiagramMode): 'N' | 'V' | 'M' => mode === 'axial' ? 'N' : mode === 'shear' ? 'V' : 'M'
const unit = (mode: DiagramMode) => mode === 'moment' ? 'kN·m' : 'kN'
const format = (value: number) => {
  const engineeringValue = value / 1000
  if (Math.abs(engineeringValue) < 5e-5) return '0.00'
  if (Math.abs(engineeringValue) >= 1000) return engineeringValue.toExponential(2)
  return engineeringValue.toFixed(2)
}

export function InternalForceDiagram({
  model,
  result,
  mode,
  toScreen,
  diagramScale,
  selectedElementId,
  onSelectElement,
  width,
  height,
}: {
  model: FrameModel
  result: AnalysisResult
  mode: DiagramMode
  toScreen: (x: number, y: number) => Point
  diagramScale: 'auto' | number
  selectedElementId: number | null
  onSelectElement: (elementId: number) => void
  width: number
  height: number
}) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const key = valueKey(mode)
  const offsetDirection = getDiagramOffsetDirection(key)
  const samples = model.elements.map((element) => ({
    element,
    points: sampleSectionForces(model, result, element.id, 60),
  }))
  const maximum = Math.max(1e-12, ...samples.flatMap((item) => item.points.map((point) => Math.abs(point[key]))))
  const scaleFactor = diagramScale === 'auto' ? 1 : diagramScale
  const maxOffset = Math.min(width, height) * 0.14 * scaleFactor
  const pixelsPerUnit = maxOffset / maximum
  const nodeById = new Map(model.nodes.map((node) => [node.id, node]))

  const handleMove = (
    event: MouseEvent<SVGLineElement>,
    elementId: number,
    p1: Point,
    p2: Point,
    points: SectionForcePoint[],
    normal: Point,
  ) => {
    const svg = event.currentTarget.ownerSVGElement
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const mouse = { x: ((event.clientX - rect.left) * width) / rect.width, y: ((event.clientY - rect.top) * height) / rect.height }
    const dx = p2.x - p1.x
    const dy = p2.y - p1.y
    const denominator = dx ** 2 + dy ** 2
    const t = denominator > 0 ? Math.min(1, Math.max(0, ((mouse.x - p1.x) * dx + (mouse.y - p1.y) * dy) / denominator)) : 0
    const targetX = points.at(-1)!.x * t
    const nearest = points.reduce((best, point) => Math.abs(point.x - targetX) < Math.abs(best.x - targetX) ? point : best)
    const base = { x: p1.x + dx * (nearest.x / points.at(-1)!.x), y: p1.y + dy * (nearest.x / points.at(-1)!.x) }
    const offset = nearest[key] * pixelsPerUnit * offsetDirection
    setTooltip({ x: base.x + normal.x * offset, y: base.y + normal.y * offset, elementId, point: nearest })
  }

  return (
    <g className={`internal-force-diagram diagram-${mode}`}>
      {samples.map(({ element, points }) => {
        const start = nodeById.get(element.startNode)
        const end = nodeById.get(element.endNode)
        if (!start || !end) return null
        const p1 = toScreen(start.x, start.y)
        const p2 = toScreen(end.x, end.y)
        const worldLength = Math.hypot(end.x - start.x, end.y - start.y)
        if (worldLength <= 1e-12) return null
        const normal = getScreenLocalNormal(start, end)
        const basePoints = points.map((point) => ({
          x: p1.x + (p2.x - p1.x) * (point.x / worldLength),
          y: p1.y + (p2.y - p1.y) * (point.x / worldLength),
        }))
        const outerPoints = points.map((point, index) => ({
          x: basePoints[index].x + normal.x * point[key] * pixelsPerUnit * offsetDirection,
          y: basePoints[index].y + normal.y * point[key] * pixelsPerUnit * offsetDirection,
        }))
        const momentExtremes = mode === 'moment'
          ? points.filter((point) => point.x > 1e-8 && point.x < worldLength - 1e-8 && Math.abs(point.V) <= maximum * 1e-9)
          : []
        return (
          <g key={element.id} className={selectedElementId === element.id ? 'selected' : ''}>
            {points.slice(0, -1).map((point, index) => (
              <polygon
                key={point.x}
                className={(point[key] + points[index + 1][key]) / 2 >= 0 ? 'diagram-positive' : 'diagram-negative'}
                points={`${basePoints[index].x},${basePoints[index].y} ${basePoints[index + 1].x},${basePoints[index + 1].y} ${outerPoints[index + 1].x},${outerPoints[index + 1].y} ${outerPoints[index].x},${outerPoints[index].y}`}
              />
            ))}
            <polyline className="diagram-outline" points={outerPoints.map((point) => `${point.x},${point.y}`).join(' ')} />
            <line className="diagram-end-line" x1={basePoints[0].x} y1={basePoints[0].y} x2={outerPoints[0].x} y2={outerPoints[0].y} />
            <line className="diagram-end-line" x1={basePoints.at(-1)!.x} y1={basePoints.at(-1)!.y} x2={outerPoints.at(-1)!.x} y2={outerPoints.at(-1)!.y} />
            <text className="diagram-value" x={outerPoints[0].x + normal.x * 10} y={outerPoints[0].y + normal.y * 10}>{format(points[0][key])}</text>
            <text className="diagram-value" x={outerPoints.at(-1)!.x + normal.x * 10} y={outerPoints.at(-1)!.y + normal.y * 10}>{format(points.at(-1)![key])}</text>
            {momentExtremes.map((point) => {
              const index = points.indexOf(point)
              const outer = outerPoints[index]
              return <g key={`extreme-${point.x}`} className="diagram-extreme">
                <circle cx={outer.x} cy={outer.y} r="4" />
                <text x={outer.x + normal.x * 15} y={outer.y + normal.y * 15}>{point.M >= 0 ? 'Mmax' : 'Mmin'} {format(point.M)}</text>
              </g>
            })}
            <line
              className="element-hit-target"
              x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
              role="button"
              tabIndex={0}
              aria-label={`选择杆件 ${element.id}`}
              onClick={() => onSelectElement(element.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') onSelectElement(element.id)
              }}
              onMouseMove={(event) => handleMove(event, element.id, p1, p2, points, normal)}
              onMouseLeave={() => setTooltip(null)}
            />
          </g>
        )
      })}
      {tooltip && <g className="diagram-tooltip" transform={`translate(${Math.min(width - 204, tooltip.x + 14)}, ${Math.max(8, tooltip.y - 86)})`}>
        <rect width="194" height="80" rx="7" />
        <text x="11" y="17" className="tooltip-title">Element {tooltip.elementId}</text>
        <text x="11" y="34">x = {tooltip.point.x.toFixed(3)} m</text>
        <text x="11" y="49">N = {format(tooltip.point.N)} kN</text>
        <text x="11" y="64">V = {format(tooltip.point.V)} kN　M = {format(tooltip.point.M)} kN·m</text>
      </g>}
      <g className="diagram-unit-badge" transform={`translate(${width - 118}, 24)`}>
        <rect width="94" height="28" rx="5" /><text x="47" y="18">{mode === 'axial' ? 'N' : mode === 'shear' ? 'V' : 'M'} · {unit(mode)}</text>
      </g>
    </g>
  )
}
