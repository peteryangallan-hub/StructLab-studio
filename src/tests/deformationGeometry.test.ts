import { describe, expect, it } from 'vitest'
import { cantileverExample } from '../examples/cantilever'
import { portalFrameExample } from '../examples/portalFrame'
import { simplySupportedBeamExample } from '../examples/simplySupportedBeam'
import { solveFrame } from '../fem/solver'
import { getMaximumElementDisplacement, sampleElementDeformation } from '../utils/deformationGeometry'

describe('Euler–Bernoulli deformation geometry', () => {
  it('uses the cubic cantilever displacement field instead of a straight chord', () => {
    const result = solveFrame(cantileverExample)
    const points = sampleElementDeformation(cantileverExample, result, 1, 8)
    const midpoint = points[4]
    const tip = result.displacements.find((item) => item.nodeId === 2)!

    expect(points[0].ux).toBeCloseTo(0, 12)
    expect(points[0].uy).toBeCloseTo(0, 12)
    expect(points.at(-1)!.uy).toBeCloseTo(tip.uy, 12)
    expect(midpoint.uy).toBeCloseTo(tip.uy * 0.3125, 12)
    expect(midpoint.uy).not.toBeCloseTo(tip.uy * 0.5, 6)
  })

  it('keeps adjacent element curves continuous at their shared node', () => {
    const result = solveFrame(simplySupportedBeamExample)
    const left = sampleElementDeformation(simplySupportedBeamExample, result, 1, 16).at(-1)!
    const right = sampleElementDeformation(simplySupportedBeamExample, result, 2, 16)[0]

    expect(left.x).toBeCloseTo(right.x, 12)
    expect(left.y).toBeCloseTo(right.y, 12)
    expect(left.ux).toBeCloseTo(right.ux, 12)
    expect(left.uy).toBeCloseTo(right.uy, 12)
  })

  it('produces continuous beam-column joints for a portal frame', () => {
    const result = solveFrame(portalFrameExample)
    const columnTop = sampleElementDeformation(portalFrameExample, result, 1, 16).at(-1)!
    const beamStart = sampleElementDeformation(portalFrameExample, result, 2, 16)[0]
    const beamEnd = sampleElementDeformation(portalFrameExample, result, 2, 16).at(-1)!
    const columnEnd = sampleElementDeformation(portalFrameExample, result, 3, 16)[0]

    expect(columnTop.x).toBeCloseTo(beamStart.x, 12)
    expect(columnTop.y).toBeCloseTo(beamStart.y, 12)
    expect(beamEnd.x).toBeCloseTo(columnEnd.x, 12)
    expect(beamEnd.y).toBeCloseTo(columnEnd.y, 12)
    expect(getMaximumElementDisplacement(portalFrameExample, result)).toBeGreaterThan(0)
  })
})
