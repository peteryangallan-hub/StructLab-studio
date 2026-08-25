import { describe, expect, it } from 'vitest'
import type { FrameModel } from '../fem/types'
import {
  addMember,
  addNode,
  deleteElementCascade,
  deleteNodeCascade,
  hasDuplicateMember,
  markAnalysisAfterModelEdit,
  setElementUniformLoad,
  setElementMomentReleases,
  setNodeLoad,
} from '../modeling/modelOperations'
import { modelToScreen, screenToModel, snapPoint, type ViewBounds } from '../utils/coordinates'

const bounds: ViewBounds = { minX: 0, maxX: 10, minY: 0, maxY: 6 }
const emptyModel = (): FrameModel => ({ nodes: [], elements: [], supports: [], nodalLoads: [], uniformLoads: [] })

describe('modeling coordinate system', () => {
  it('round-trips model and screen coordinates with Y inversion', () => {
    const modelPoint = { x: 4, y: 3 }
    const screenPoint = modelToScreen(modelPoint, bounds, 900, 520, 60)
    const recovered = screenToModel(screenPoint, bounds, 900, 520, 60)
    expect(recovered.x).toBeCloseTo(modelPoint.x, 12)
    expect(recovered.y).toBeCloseTo(modelPoint.y, 12)
    expect(modelToScreen({ x: 4, y: 4 }, bounds, 900, 520, 60).y).toBeLessThan(screenPoint.y)
  })

  it('snaps a model point to the selected grid size', () => {
    expect(snapPoint({ x: 3.14, y: 2.87 }, 1)).toEqual({ x: 3, y: 3 })
    expect(snapPoint({ x: 3.14, y: 2.87 }, 0.5)).toEqual({ x: 3, y: 3 })
  })
})

describe('modeling topology operations', () => {
  it('does not add a duplicate node', () => {
    const first = addNode(emptyModel(), { x: 2, y: 3 })
    const duplicate = addNode(first.model, { x: 2, y: 3 })
    expect(first.created).toBe(true)
    expect(duplicate.created).toBe(false)
    expect(duplicate.model.nodes).toHaveLength(1)
  })

  it('rejects duplicate members in either direction', () => {
    const model = emptyModel()
    model.nodes = [{ id: 1, x: 0, y: 0 }, { id: 2, x: 4, y: 0 }]
    const created = addMember(model, 1, 2, { E: 206e9, A: 0.02, I: 8e-5 }).model
    expect(hasDuplicateMember(created.elements, 1, 2)).toBe(true)
    expect(hasDuplicateMember(created.elements, 2, 1)).toBe(true)
    expect(() => addMember(created, 2, 1, { E: 206e9, A: 0.02, I: 8e-5 })).toThrow('已经存在杆件')
  })

  it('deletes connected members, supports, nodal loads and their UDLs with a node', () => {
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 4, y: 0 }, { id: 3, x: 8, y: 0 }],
      elements: [
        { id: 1, startNode: 1, endNode: 2, E: 206e9, A: 0.02, I: 8e-5 },
        { id: 2, startNode: 2, endNode: 3, E: 206e9, A: 0.02, I: 8e-5 },
      ],
      supports: [{ nodeId: 2, type: 'pinned' }],
      nodalLoads: [{ nodeId: 2, fx: 0, fy: -10, moment: 0 }],
      uniformLoads: [{ elementId: 1, q: -5 }, { elementId: 2, q: -5 }],
    }
    const deleted = deleteNodeCascade(model, 2)
    expect(deleted.nodes.map((node) => node.id)).toEqual([1, 3])
    expect(deleted.elements).toEqual([])
    expect(deleted.supports).toEqual([])
    expect(deleted.nodalLoads).toEqual([])
    expect(deleted.uniformLoads).toEqual([])
  })

  it('stores one editable load per target and removes zero-valued loads', () => {
    const model = emptyModel()
    const withNodeLoad = setNodeLoad(model, 1, { fx: 4, fy: -9, moment: 2 })
    expect(withNodeLoad.nodalLoads).toEqual([{ nodeId: 1, fx: 4, fy: -9, moment: 2 }])
    expect(setNodeLoad(withNodeLoad, 1, { fx: 0, fy: 0, moment: 0 }).nodalLoads).toEqual([])

    const withUniformLoad = setElementUniformLoad(model, 3, -6)
    expect(withUniformLoad.uniformLoads).toEqual([{ elementId: 3, q: -6 }])
    expect(setElementUniformLoad(withUniformLoad, 3, 0).uniformLoads).toEqual([])
  })

  it('deletes a member together with its uniform load only', () => {
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 4, y: 0 }, { id: 3, x: 8, y: 0 }],
      elements: [
        { id: 1, startNode: 1, endNode: 2, E: 206e9, A: 0.02, I: 8e-5 },
        { id: 2, startNode: 2, endNode: 3, E: 206e9, A: 0.02, I: 8e-5 },
      ],
      supports: [],
      nodalLoads: [],
      uniformLoads: [{ elementId: 1, q: -5 }, { elementId: 2, q: -7 }],
    }
    const deleted = deleteElementCascade(model, 1)
    expect(deleted.elements.map((element) => element.id)).toEqual([2])
    expect(deleted.uniformLoads).toEqual([{ elementId: 2, q: -7 }])
    expect(deleted.nodes).toHaveLength(3)
  })

  it('marks a valid analysis stale after a model edit', () => {
    expect(markAnalysisAfterModelEdit('valid')).toBe('stale')
    expect(markAnalysisAfterModelEdit('idle')).toBe('idle')
  })

  it('updates member-end moment releases without changing the node support', () => {
    const model: FrameModel = {
      nodes: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 4, y: 0 }],
      elements: [{ id: 1, startNode: 1, endNode: 2, E: 206e9, A: 0.02, I: 8e-5 }],
      supports: [{ nodeId: 1, type: 'pinned' }],
      nodalLoads: [],
      uniformLoads: [],
    }
    const updated = setElementMomentReleases(model, 1, true, false)
    expect(updated.elements[0].releaseStartMoment).toBe(true)
    expect(updated.elements[0].releaseEndMoment).toBe(false)
    expect(updated.supports).toEqual(model.supports)
  })
})
