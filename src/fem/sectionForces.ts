import type { AnalysisResult, ElementEndForce, FrameModel } from './types'

export interface SectionForces {
  N: number // N; positive = tension
  V: number // N; positive = positive local-y resultant on the left segment
  M: number // N·m; positive = sagging
}

export interface SectionForcePoint extends SectionForces {
  x: number // local coordinate from node i, m
}

export interface SectionForceExtrema {
  Nmin: SectionForcePoint
  Nmax: SectionForcePoint
  Vmin: SectionForcePoint
  Vmax: SectionForcePoint
  Mmin: SectionForcePoint
  Mmax: SectionForcePoint
}

/**
 * Section equilibrium for the left part of a member cut at x.
 *
 * The V0.1 end vector contains local nodal actions
 * [N1, V1, M1, N2, V2, M2], with +M counter-clockwise.
 * The display convention used here is:
 *   N(x) = -N1                      (positive tension)
 *   V(x) =  V1 + q x                (positive left-segment shear)
 *   M(x) = -M1 + V1 x + q x² / 2   (positive sagging)
 * Therefore dM/dx = V. q acts along local +y and is expressed in N/m.
 */
export function getSectionForces(
  endForce: ElementEndForce,
  q: number,
  L: number,
  x: number,
): SectionForces {
  if (!Number.isFinite(x) || x < -1e-10 || x > L + 1e-10) {
    throw new Error(`截面坐标 x 必须位于 0 到 ${L} m 之间。`)
  }
  const clampedX = Math.min(L, Math.max(0, x))
  return {
    N: -endForce.N1,
    V: endForce.V1 + q * clampedX,
    M: -endForce.M1 + endForce.V1 * clampedX + (q * clampedX ** 2) / 2,
  }
}

function getElementContext(model: FrameModel, result: AnalysisResult, elementId: number) {
  const element = model.elements.find((item) => item.id === elementId)
  const endForce = result.elementEndForces.find((item) => item.elementId === elementId)
  if (!element || !endForce) throw new Error(`找不到杆件 ${elementId} 的分析结果。`)
  const start = model.nodes.find((node) => node.id === element.startNode)
  const end = model.nodes.find((node) => node.id === element.endNode)
  if (!start || !end) throw new Error(`杆件 ${elementId} 引用了不存在的节点。`)
  const L = Math.hypot(end.x - start.x, end.y - start.y)
  const q = model.uniformLoads
    .filter((load) => load.elementId === elementId)
    .reduce((sum, load) => sum + load.q * 1000, 0)
  return { element, endForce, start, end, L, q }
}

export function getElementSectionForces(
  model: FrameModel,
  result: AnalysisResult,
  elementId: number,
  x: number,
): SectionForces {
  const { endForce, q, L } = getElementContext(model, result, elementId)
  return getSectionForces(endForce, q, L, x)
}

/** Samples true equilibrium functions and inserts the exact V(x)=0 moment-extreme position. */
export function sampleSectionForces(
  model: FrameModel,
  result: AnalysisResult,
  elementId: number,
  sampleCount = 60,
): SectionForcePoint[] {
  const { endForce, q, L } = getElementContext(model, result, elementId)
  const divisions = Math.max(2, Math.floor(sampleCount))
  const positions = Array.from({ length: divisions + 1 }, (_, index) => (L * index) / divisions)

  if (Math.abs(q) > 1e-12) {
    const momentExtremeX = -endForce.V1 / q
    if (momentExtremeX > 1e-10 && momentExtremeX < L - 1e-10) positions.push(momentExtremeX)
  }

  return [...new Set(positions.map((x) => Number(x.toPrecision(14))))]
    .sort((a, b) => a - b)
    .map((x) => ({ x, ...getSectionForces(endForce, q, L, x) }))
}

export function getSectionForceExtrema(points: SectionForcePoint[]): SectionForceExtrema {
  if (points.length === 0) throw new Error('截面内力采样不能为空。')
  const minBy = (key: keyof SectionForces) => points.reduce((best, point) => (point[key] < best[key] ? point : best))
  const maxBy = (key: keyof SectionForces) => points.reduce((best, point) => (point[key] > best[key] ? point : best))
  return {
    Nmin: minBy('N'), Nmax: maxBy('N'),
    Vmin: minBy('V'), Vmax: maxBy('V'),
    Mmin: minBy('M'), Mmax: maxBy('M'),
  }
}
