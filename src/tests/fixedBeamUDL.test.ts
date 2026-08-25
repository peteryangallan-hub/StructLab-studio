import { describe, expect, it } from 'vitest'
import { getUniformLoadEquivalentNodalForces } from '../fem/loads'
import { solveFrame } from '../fem/solver'
import type { FrameModel } from '../fem/types'

describe('fixed-ended beam with a full-span uniform load', () => {
  it('uses the standard consistent nodal load vector', () => {
    expect(getUniformLoadEquivalentNodalForces(12, 6)).toEqual([0, 36, 36, 0, 36, -36])
  })

  it('matches reactions and fixed-end moments', () => {
    const L = 6
    const q = 12_000
    const model: FrameModel = {
      nodes: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: L, y: 0 },
      ],
      elements: [{ id: 1, startNode: 1, endNode: 2, E: 210e9, A: 0.02, I: 8e-5 }],
      supports: [
        { nodeId: 1, type: 'fixed' },
        { nodeId: 2, type: 'fixed' },
      ],
      nodalLoads: [],
      uniformLoads: [{ elementId: 1, q: -q / 1000 }],
    }

    const result = solveFrame(model)
    const force = result.elementEndForces[0]

    expect(result.reactions[0].ry).toBeCloseTo((q * L) / 2, 5)
    expect(result.reactions[1].ry).toBeCloseTo((q * L) / 2, 5)
    expect(Math.abs(force.M1)).toBeCloseTo((q * L ** 2) / 12, 5)
    expect(Math.abs(force.M2)).toBeCloseTo((q * L ** 2) / 12, 5)
    expect(Math.sign(force.M1)).toBe(-Math.sign(force.M2))
  })
})
