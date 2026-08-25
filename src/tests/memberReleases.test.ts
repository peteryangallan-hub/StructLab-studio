import { describe, expect, it } from 'vitest'
import { portalFrameExample } from '../examples/portalFrame'
import { getLocalStiffnessMatrix } from '../fem/frameElement'
import { getUniformLoadEquivalentNodalForces } from '../fem/loads'
import { multiplyMatrixVector } from '../fem/matrix'
import { applyFrameEndReleases, recoverReleasedLocalDisplacements } from '../fem/releases'
import { getElementSectionForces } from '../fem/sectionForces'
import { solveFrame } from '../fem/solver'
import type { FrameModel } from '../fem/types'
import { sampleElementDeformation } from '../utils/deformationGeometry'

const E = 210e9
const A = 0.02
const I = 9e-5

describe('member moment release static condensation', () => {
  it('preserves the complete V0.3 result when both release flags are false', () => {
    const legacy = solveFrame(portalFrameExample)
    const explicitRigid: FrameModel = {
      ...structuredClone(portalFrameExample),
      elements: portalFrameExample.elements.map((element) => ({
        ...element,
        releaseStartMoment: false,
        releaseEndMoment: false,
      })),
    }
    expect(solveFrame(explicitRigid)).toEqual(legacy)
  })

  it.each([
    { start: true, end: false, releasedDofs: [2] },
    { start: false, end: true, releasedDofs: [5] },
    { start: true, end: true, releasedDofs: [2, 5] },
  ])('recovers zero force at released rotations for $releasedDofs', ({ start, end, releasedDofs }) => {
    const L = 6
    const stiffness = getLocalStiffnessMatrix(E, A, I, L)
    const load = getUniformLoadEquivalentNodalForces(-12_000, L)
    const release = applyFrameEndReleases(stiffness, load, { start, end })
    const nodalDisplacement = [0.0002, -0.001, 0.004, 0.0005, -0.003, -0.002]
    const recovered = recoverReleasedLocalDisplacements(nodalDisplacement, release.releaseData)
    const force = multiplyMatrixVector(stiffness, recovered).map((value, index) => value - load[index])

    releasedDofs.forEach((dof) => expect(force[dof]).toBeCloseTo(0, 7))
    releasedDofs.forEach((dof) => {
      expect(release.condensedStiffness[dof].every((value) => value === 0)).toBe(true)
      expect(release.condensedStiffness.every((row) => row[dof] === 0)).toBe(true)
      expect(release.condensedLoad[dof]).toBe(0)
    })
  })
})

describe('released beam analytical solutions', () => {
  it('matches a simply supported beam with a center point load', () => {
    const L = 8
    const P = 40_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L / 2, y: 0 }, { id: 3, x: L, y: 0 }],
      elements: [
        { id: 1, startNode: 1, endNode: 2, E, A, I, releaseStartMoment: true },
        { id: 2, startNode: 2, endNode: 3, E, A, I, releaseEndMoment: true },
      ],
      supports: [{ nodeId: 1, type: 'pinned' }, { nodeId: 3, type: 'roller' }],
      nodalLoads: [{ nodeId: 2, fx: 0, fy: -P / 1000, moment: 0 }],
      uniformLoads: [],
    }
    const result = solveFrame(model)
    const left = result.reactions.find((reaction) => reaction.nodeId === 1)!
    const right = result.reactions.find((reaction) => reaction.nodeId === 3)!
    const center = result.displacements.find((displacement) => displacement.nodeId === 2)!
    const end1 = result.elementEndForces.find((force) => force.elementId === 1)!
    const end2 = result.elementEndForces.find((force) => force.elementId === 2)!

    expect(left.ry).toBeCloseTo(P / 2, 5)
    expect(right.ry).toBeCloseTo(P / 2, 5)
    expect(end1.M1).toBeCloseTo(0, 7)
    expect(end2.M2).toBeCloseTo(0, 7)
    expect(getElementSectionForces(model, result, 1, L / 2).M).toBeCloseTo((P * L) / 4, 4)
    expect(Math.abs(center.uy)).toBeCloseTo((P * L ** 3) / (48 * E * I), 9)
  })

  it('condenses a full-span UDL and matches the simply supported solution', () => {
    const L = 8
    const q = 10_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L, y: 0 }],
      elements: [{ id: 1, startNode: 1, endNode: 2, E, A, I, releaseStartMoment: true, releaseEndMoment: true }],
      supports: [{ nodeId: 1, type: 'pinned' }, { nodeId: 2, type: 'roller' }],
      nodalLoads: [],
      uniformLoads: [{ elementId: 1, q: -q / 1000 }],
    }
    const result = solveFrame(model)
    const left = result.reactions.find((reaction) => reaction.nodeId === 1)!
    const right = result.reactions.find((reaction) => reaction.nodeId === 2)!
    const endForce = result.elementEndForces[0]

    expect(left.ry).toBeCloseTo((q * L) / 2, 5)
    expect(right.ry).toBeCloseTo((q * L) / 2, 5)
    expect(endForce.M1).toBeCloseTo(0, 7)
    expect(endForce.M2).toBeCloseTo(0, 7)
    expect(getElementSectionForces(model, result, 1, L / 2).M).toBeCloseTo((q * L ** 2) / 8, 4)
    expect(getElementSectionForces(model, result, 1, 0).V).toBeCloseTo((q * L) / 2, 5)
    expect(getElementSectionForces(model, result, 1, L).V).toBeCloseTo((-q * L) / 2, 5)
    expect(getElementSectionForces(model, result, 1, L / 2).N).toBeCloseTo(0, 8)
    expect(getElementSectionForces(model, result, 1, 0).M).toBeCloseTo(0, 7)
    expect(getElementSectionForces(model, result, 1, L).M).toBeCloseTo(0, 7)
    const midpoint = sampleElementDeformation(model, result, 1, 40)[20]
    expect(Math.abs(midpoint.uy)).toBeCloseTo((5 * q * L ** 4) / (384 * E * I), 9)
    expect(Math.abs(result.elementLocalDisplacements[0].rotation1)).toBeGreaterThan(0)
    expect(result.displacements[0].rotation).toBe(0)
  })

  it('keeps the rigid-end moment while releasing only the j end', () => {
    const L = 6
    const q = 12_000
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: L, y: 0 }],
      elements: [{ id: 1, startNode: 1, endNode: 2, E, A, I, releaseEndMoment: true }],
      supports: [{ nodeId: 1, type: 'fixed' }, { nodeId: 2, type: 'roller' }],
      nodalLoads: [],
      uniformLoads: [{ elementId: 1, q: -q / 1000 }],
    }
    const result = solveFrame(model)
    const endForce = result.elementEndForces[0]
    expect(Math.abs(endForce.M1)).toBeCloseTo((q * L ** 2) / 8, 4)
    expect(endForce.M2).toBeCloseTo(0, 7)
    expect(result.reactions.reduce((sum, reaction) => sum + (reaction.ry ?? 0), 0)).toBeCloseTo(q * L, 5)
  })
})

describe('released frames and instability', () => {
  it('returns zero moments at both released portal beam ends', () => {
    const model = structuredClone(portalFrameExample)
    model.elements = model.elements.map((element) => element.id === 2
      ? { ...element, releaseStartMoment: true, releaseEndMoment: true }
      : element)
    const result = solveFrame(model)
    const beam = result.elementEndForces.find((force) => force.elementId === 2)!
    expect(beam.M1).toBeCloseTo(0, 7)
    expect(beam.M2).toBeCloseTo(0, 7)
    expect(result.displacements.every((item) => [item.ux, item.uy, item.rotation].every(Number.isFinite))).toBe(true)
  })

  it('reports a mechanism created by releases without returning NaN', () => {
    const model: FrameModel = {
      nodes: [
        { id: 1, x: 0, y: 0 }, { id: 2, x: 0, y: 3 },
        { id: 3, x: 4, y: 3 }, { id: 4, x: 4, y: 0 },
      ],
      elements: [
        { id: 1, startNode: 1, endNode: 2, E, A, I },
        { id: 2, startNode: 2, endNode: 3, E, A, I, releaseStartMoment: true, releaseEndMoment: true },
        { id: 3, startNode: 3, endNode: 4, E, A, I },
      ],
      supports: [{ nodeId: 1, type: 'pinned' }, { nodeId: 4, type: 'pinned' }],
      nodalLoads: [{ nodeId: 2, fx: 10, fy: 0, moment: 0 }],
      uniformLoads: [],
    }
    expect(() => solveFrame(model)).toThrow(/奇异|无法求解/)
  })
})
