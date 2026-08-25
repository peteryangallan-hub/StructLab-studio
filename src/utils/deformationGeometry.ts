import type { AnalysisResult, FrameModel, NodeDisplacement } from '../fem/types'
import { getElementGeometry } from '../fem/transformation'

export interface DeformationSample {
  t: number
  x: number
  y: number
  ux: number
  uy: number
}

/**
 * Samples the Euler–Bernoulli element displacement field.
 * Axial displacement is linear; transverse displacement uses the cubic
 * Hermite functions associated with [v1, theta1, v2, theta2].
 */
export function sampleElementDeformation(
  model: FrameModel,
  result: AnalysisResult,
  elementId: number,
  sampleCount = 24,
  multiplier = 1,
): DeformationSample[] {
  const element = model.elements.find((item) => item.id === elementId)
  if (!element) return []
  const start = model.nodes.find((node) => node.id === element.startNode)
  const end = model.nodes.find((node) => node.id === element.endNode)
  const startDisplacement = result.displacements.find((item) => item.nodeId === element.startNode)
  const endDisplacement = result.displacements.find((item) => item.nodeId === element.endNode)
  if (!start || !end || !startDisplacement || !endDisplacement) return []

  const { L, c, s } = getElementGeometry(start.x, start.y, end.x, end.y)
  const local = (displacement: NodeDisplacement) => ({
    u: c * displacement.ux + s * displacement.uy,
    v: -s * displacement.ux + c * displacement.uy,
    theta: displacement.rotation,
  })
  const d1 = local(startDisplacement)
  const d2 = local(endDisplacement)
  const recovered = result.elementLocalDisplacements?.find((item) => item.elementId === elementId)
  if (recovered) {
    d1.u = recovered.u1
    d1.v = recovered.v1
    d1.theta = recovered.rotation1
    d2.u = recovered.u2
    d2.v = recovered.v2
    d2.theta = recovered.rotation2
  }
  const q = model.uniformLoads
    .filter((load) => load.elementId === elementId)
    .reduce((sum, load) => sum + load.q * 1000, 0)
  const divisions = Math.max(2, Math.floor(sampleCount))

  return Array.from({ length: divisions + 1 }, (_, index) => {
    const t = index / divisions
    const t2 = t * t
    const t3 = t2 * t
    const h1 = 1 - 3 * t2 + 2 * t3
    const h2 = L * (t - 2 * t2 + t3)
    const h3 = 3 * t2 - 2 * t3
    const h4 = L * (-t2 + t3)
    const localU = (1 - t) * d1.u + t * d2.u
    const x = L * t
    // The Hermite field carries nodal/recovered end DOFs. This zero-value,
    // zero-slope bubble is the exact particular solution for a constant q,
    // so a one-element full-span UDL still shows its internal deflection.
    const uniformLoadBubble = q * x ** 2 * (L - x) ** 2 / (24 * element.E * element.I)
    const localV = h1 * d1.v + h2 * d1.theta + h3 * d2.v + h4 * d2.theta + uniformLoadBubble
    const ux = c * localU - s * localV
    const uy = s * localU + c * localV
    const originalX = start.x + (end.x - start.x) * t
    const originalY = start.y + (end.y - start.y) * t
    return {
      t,
      x: originalX + ux * multiplier,
      y: originalY + uy * multiplier,
      ux,
      uy,
    }
  })
}

export function getMaximumElementDisplacement(model: FrameModel, result: AnalysisResult, sampleCount = 24): number {
  return Math.max(
    0,
    ...model.elements.flatMap((element) =>
      sampleElementDeformation(model, result, element.id, sampleCount).map((point) => Math.hypot(point.ux, point.uy)),
    ),
  )
}
