import { describe, expect, it } from 'vitest'
import { solveFrame } from '../fem/solver'
import type { FrameModel } from '../fem/types'

const baseModel = (): FrameModel => ({
  nodes: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 4, y: 0 },
  ],
  elements: [{ id: 1, startNode: 1, endNode: 2, E: 210e9, A: 0.02, I: 8e-5 }],
  supports: [{ nodeId: 1, type: 'fixed' }],
  nodalLoads: [],
  uniformLoads: [],
})

describe('model validation and instability handling', () => {
  it('rejects a zero-length element', () => {
    const model = baseModel()
    model.nodes[1] = { id: 2, x: 0, y: 0 }
    expect(() => solveFrame(model)).toThrow('长度为 0')
  })

  it('rejects non-positive section properties', () => {
    const model = baseModel()
    model.elements[0].I = 0
    expect(() => solveFrame(model)).toThrow('E、A、I 必须为正数')
  })

  it('reports an unstable unsupported structure without leaking a matrix error', () => {
    const model = baseModel()
    model.supports = []
    expect(() => solveFrame(model)).toThrow('整体刚度矩阵奇异')
  })
})
