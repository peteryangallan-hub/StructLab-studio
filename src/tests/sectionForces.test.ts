import { describe, expect, it } from 'vitest'
import { getElementSectionForces, sampleSectionForces } from '../fem/sectionForces'
import { solveFrame } from '../fem/solver'
import type { FrameModel } from '../fem/types'

const material = { E: 210e9, A: 0.02, I: 8e-5 }

describe('section equilibrium: cantilever end point load', () => {
  it('produces constant shear and a linear hogging moment', () => {
    const L = 4
    const P = 20_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L, y: 0 }],
      elements: [{ id: 1, startNode: 1, endNode: 2, ...material }],
      supports: [{ nodeId: 1, type: 'fixed' }],
      nodalLoads: [{ nodeId: 2, fx: 0, fy: -P / 1000, moment: 0 }],
      uniformLoads: [],
    }
    const result = solveFrame(model)
    for (const x of [0, L / 4, L / 2, (3 * L) / 4, L]) {
      const force = getElementSectionForces(model, result, 1, x)
      expect(force.V).toBeCloseTo(P, 6)
      expect(force.M).toBeCloseTo(-P * (L - x), 5)
    }
  })
})

describe('section equilibrium: simply supported midspan point load', () => {
  it('produces opposing shears and a triangular sagging moment diagram', () => {
    const L = 8
    const P = 40_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L / 2, y: 0 }, { id: 3, x: L, y: 0 }],
      elements: [
        { id: 1, startNode: 1, endNode: 2, ...material },
        { id: 2, startNode: 2, endNode: 3, ...material },
      ],
      supports: [{ nodeId: 1, type: 'pinned' }, { nodeId: 3, type: 'roller' }],
      nodalLoads: [{ nodeId: 2, fx: 0, fy: -P / 1000, moment: 0 }],
      uniformLoads: [],
    }
    const result = solveFrame(model)
    const leftStart = getElementSectionForces(model, result, 1, 0)
    const leftEnd = getElementSectionForces(model, result, 1, L / 2)
    const rightStart = getElementSectionForces(model, result, 2, 0)
    const rightEnd = getElementSectionForces(model, result, 2, L / 2)
    expect(leftStart.M).toBeCloseTo(0, 5)
    expect(leftEnd.M).toBeCloseTo((P * L) / 4, 5)
    expect(rightStart.M).toBeCloseTo((P * L) / 4, 5)
    expect(rightEnd.M).toBeCloseTo(0, 5)
    expect(leftStart.V).toBeCloseTo(P / 2, 5)
    expect(rightStart.V).toBeCloseTo(-P / 2, 5)
  })
})

describe('section equilibrium: simply supported full-span UDL', () => {
  it('produces linear shear and a quadratic moment with the exact midspan maximum', () => {
    const L = 8
    const w = 12_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L, y: 0 }],
      elements: [{ id: 1, startNode: 1, endNode: 2, ...material }],
      supports: [{ nodeId: 1, type: 'pinned' }, { nodeId: 2, type: 'roller' }],
      nodalLoads: [],
      uniformLoads: [{ elementId: 1, q: -w / 1000 }],
    }
    const result = solveFrame(model)
    for (const x of [0, L / 4, L / 2, (3 * L) / 4, L]) {
      const force = getElementSectionForces(model, result, 1, x)
      expect(force.V).toBeCloseTo((w * L) / 2 - w * x, 5)
      expect(force.M).toBeCloseTo((w * L * x) / 2 - (w * x ** 2) / 2, 5)
    }
    expect(getElementSectionForces(model, result, 1, L / 2).M).toBeCloseTo((w * L ** 2) / 8, 5)
    expect(sampleSectionForces(model, result, 1).some((point) => Math.abs(point.x - L / 2) < 1e-10)).toBe(true)
  })
})

describe('section equilibrium: fixed-ended full-span UDL', () => {
  it('produces hogging ends and the theoretical sagging midspan moment', () => {
    const L = 6
    const w = 12_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L, y: 0 }],
      elements: [{ id: 1, startNode: 1, endNode: 2, ...material }],
      supports: [{ nodeId: 1, type: 'fixed' }, { nodeId: 2, type: 'fixed' }],
      nodalLoads: [],
      uniformLoads: [{ elementId: 1, q: -w / 1000 }],
    }
    const result = solveFrame(model)
    const start = getElementSectionForces(model, result, 1, 0)
    const middle = getElementSectionForces(model, result, 1, L / 2)
    const end = getElementSectionForces(model, result, 1, L)
    expect(start.M).toBeCloseTo((-w * L ** 2) / 12, 5)
    expect(middle.M).toBeCloseTo((w * L ** 2) / 24, 5)
    expect(end.M).toBeCloseTo((-w * L ** 2) / 12, 5)
    expect(result.reactions[0].ry).toBeCloseTo((w * L) / 2, 5)
    expect(result.reactions[1].ry).toBeCloseTo((w * L) / 2, 5)
  })
})
