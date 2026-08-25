import type { AnalysisResult } from '../fem/types'

const display = (value: number | null, divisor = 1) => {
  if (value === null) return '—'
  const scaled = value / divisor
  if (Math.abs(scaled) < 5e-10) return '0.0000'
  if (Math.abs(scaled) >= 1e5 || Math.abs(scaled) < 1e-4) return scaled.toExponential(4)
  return scaled.toFixed(4)
}

export function ResultsPanel({ result }: { result: AnalysisResult }) {
  return (
    <section className="results-section" id="results">
      <div className="section-heading">
        <div><span className="eyebrow">ANALYSIS OUTPUT</span><h2>计算结果</h2></div>
        <div className="success-pill"><span /> 线弹性求解完成</div>
      </div>
      <div className="results-grid">
        <article className="result-card">
          <div className="result-card__title"><span>01</span><h3>节点位移</h3></div>
          <div className="table-scroll"><table className="result-table">
            <thead><tr><th>Node</th><th>Ux (mm)</th><th>Uy (mm)</th><th>Rotation (rad)</th></tr></thead>
            <tbody>{result.displacements.map((row) => <tr key={row.nodeId}><td>{row.nodeId}</td><td>{display(row.ux, 0.001)}</td><td>{display(row.uy, 0.001)}</td><td>{display(row.rotation)}</td></tr>)}</tbody>
          </table></div>
        </article>
        <article className="result-card">
          <div className="result-card__title"><span>02</span><h3>支座反力</h3></div>
          <div className="table-scroll"><table className="result-table">
            <thead><tr><th>Node</th><th>Rx (kN)</th><th>Ry (kN)</th><th>M (kN·m)</th></tr></thead>
            <tbody>{result.reactions.map((row, index) => <tr key={`${row.nodeId}-${index}`}><td>{row.nodeId}</td><td>{display(row.rx, 1000)}</td><td>{display(row.ry, 1000)}</td><td>{display(row.moment, 1000)}</td></tr>)}</tbody>
          </table></div>
        </article>
        <article className="result-card result-card--full">
          <div className="result-card__title"><span>03</span><h3>有限元杆端作用量（局部坐标）</h3></div>
          <div className="table-scroll"><table className="result-table">
            <thead><tr><th>Element</th><th>N1 (kN)</th><th>V1 (kN)</th><th>M1 (kN·m)</th><th>N2 (kN)</th><th>V2 (kN)</th><th>M2 (kN·m)</th></tr></thead>
            <tbody>{result.elementEndForces.map((row) => <tr key={row.elementId}><td>{row.elementId}</td><td>{display(row.N1, 1000)}</td><td>{display(row.V1, 1000)}</td><td>{display(row.M1, 1000)}</td><td>{display(row.N2, 1000)}</td><td>{display(row.V2, 1000)}</td><td>{display(row.M2, 1000)}</td></tr>)}</tbody>
          </table></div>
          <p className="result-footnote">V0.1 原始端作用量顺序 [N1, V1, M1, N2, V2, M2]；正方向对应局部自由度正向。N/V/M 图采用截面显示约定：拉力、左段正剪力、下挠弯矩为正。</p>
        </article>
      </div>
    </section>
  )
}
