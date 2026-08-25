import { getSectionForceExtrema, sampleSectionForces } from '../fem/sectionForces'
import type { AnalysisResult, FrameModel } from '../fem/types'

const format = (value: number) => {
  const converted = value / 1000
  if (Math.abs(converted) < 5e-5) return '0.000'
  if (Math.abs(converted) >= 1000) return converted.toExponential(3)
  return converted.toFixed(3)
}

function Value({ label, value, unit }: { label: string; value: number; unit: string }) {
  return <div className="element-value"><span>{label}</span><strong>{format(value)}</strong><small>{unit}</small></div>
}

export function ElementResultPanel({
  model,
  result,
  elementId,
}: {
  model: FrameModel
  result: AnalysisResult
  elementId: number | null
}) {
  const element = model.elements.find((item) => item.id === elementId)
  if (!element) return (
    <section className="element-result-panel element-result-panel--empty">
      <span>SELECT ELEMENT</span><p>点击内力图中的杆件查看详细截面结果。</p>
    </section>
  )
  const points = sampleSectionForces(model, result, element.id)
  const extrema = getSectionForceExtrema(points)
  const start = points[0]
  const end = points.at(-1)!

  return (
    <section className="element-result-panel">
      <div className="element-result-heading">
        <div><span className="eyebrow">SELECTED MEMBER</span><h3>Element {element.id}</h3></div>
        <div className="element-length"><span>Length</span><strong>{end.x.toFixed(3)}</strong><small>m</small></div>
      </div>
      <div className="element-result-body">
        <div className="end-force-block">
          <h4>End i · Node {element.startNode}<span className={element.releaseStartMoment ? 'released' : ''}>{element.releaseStartMoment ? 'Moment Released' : 'Rigid'}</span></h4>
          <div><Value label="N" value={start.N} unit="kN" /><Value label="V" value={start.V} unit="kN" /><Value label="M" value={start.M} unit="kN·m" /></div>
        </div>
        <div className="end-force-block">
          <h4>End j · Node {element.endNode}<span className={element.releaseEndMoment ? 'released' : ''}>{element.releaseEndMoment ? 'Moment Released' : 'Rigid'}</span></h4>
          <div><Value label="N" value={end.N} unit="kN" /><Value label="V" value={end.V} unit="kN" /><Value label="M" value={end.M} unit="kN·m" /></div>
        </div>
        <div className="extrema-block">
          <h4>Sampled extrema</h4>
          <table>
            <thead><tr><th>Result</th><th>Minimum</th><th>x (m)</th><th>Maximum</th><th>x (m)</th></tr></thead>
            <tbody>
              <tr><td>N (kN)</td><td>{format(extrema.Nmin.N)}</td><td>{extrema.Nmin.x.toFixed(3)}</td><td>{format(extrema.Nmax.N)}</td><td>{extrema.Nmax.x.toFixed(3)}</td></tr>
              <tr><td>V (kN)</td><td>{format(extrema.Vmin.V)}</td><td>{extrema.Vmin.x.toFixed(3)}</td><td>{format(extrema.Vmax.V)}</td><td>{extrema.Vmax.x.toFixed(3)}</td></tr>
              <tr><td>M (kN·m)</td><td>{format(extrema.Mmin.M)}</td><td>{extrema.Mmin.x.toFixed(3)}</td><td>{format(extrema.Mmax.M)}</td><td>{extrema.Mmax.x.toFixed(3)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
