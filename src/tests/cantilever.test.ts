import { describe, expect, it } from 'vitest'
import { solveFrame } from '../fem/solver'
import type { FrameModel } from '../fem/types'

describe('cantilever with an end point load', () => {
  it('matches the Euler–Bernoulli closed-form solution', () => {
    const L = 4
    const P = 20_000
    const E = 210e9
    const I = 8e-5
    const model: FrameModel = {
      nodes: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: L, y: 0 },
      ],
      elements: [{ id: 1, startNode: 1, endNode: 2, E, A: 0.02, I }],
      supports: [{ nodeId: 1, type: 'fixed' }],
      nodalLoads: [{ nodeId: 2, fx: 0, fy: -P / 1000, moment: 0 }],
      uniformLoads: [],
    }

    const result = solveFrame(model)
    const tip = result.displacements.find((item) => item.nodeId === 2)!
    const fixed = result.reactions[0]
    const endForce = result.elementEndForces[0]

    expect(Math.abs(tip.uy)).toBeCloseTo((P * L ** 3) / (3 * E * I), 10)
    expect(Math.abs(tip.rotation)).toBeCloseTo((P * L ** 2) / (2 * E * I), 10)
    expect(fixed.ry).toBeCloseTo(P, 6)
    expect(Math.abs(fixed.moment!)).toBeCloseTo(P * L, 5)
    expect(Math.abs(endForce.V1)).toBeCloseTo(P, 6)
    expect(Math.abs(endForce.M1)).toBeCloseTo(P * L, 5)
  })
})
