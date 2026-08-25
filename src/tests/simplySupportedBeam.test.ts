import { describe, expect, it } from 'vitest'
import { solveFrame } from '../fem/solver'
import type { FrameModel } from '../fem/types'

describe('simply supported beam with a midspan point load', () => {
  it('matches reactions, midspan displacement and moment', () => {
    const L = 8
    const P = 40_000
    const E = 210e9
    const I = 9e-5
    const model: FrameModel = {
      nodes: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: L / 2, y: 0 },
        { id: 3, x: L, y: 0 },
      ],
      elements: [
        { id: 1, startNode: 1, endNode: 2, E, A: 0.02, I },
        { id: 2, startNode: 2, endNode: 3, E, A: 0.02, I },
      ],
      supports: [
        { nodeId: 1, type: 'pinned' },
        { nodeId: 3, type: 'roller' },
      ],
      nodalLoads: [{ nodeId: 2, fx: 0, fy: -P / 1000, moment: 0 }],
      uniformLoads: [],
    }

    const result = solveFrame(model)
    const middle = result.displacements.find((item) => item.nodeId === 2)!

    expect(result.reactions[0].ry).toBeCloseTo(P / 2, 5)
    expect(result.reactions[1].ry).toBeCloseTo(P / 2, 5)
    expect(Math.abs(middle.uy)).toBeCloseTo((P * L ** 3) / (48 * E * I), 10)
    expect(Math.abs(result.elementEndForces[0].M2)).toBeCloseTo((P * L) / 4, 5)
  })
})
