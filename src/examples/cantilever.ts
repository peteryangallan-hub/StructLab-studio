import type { FrameModel } from '../fem/types'

export const cantileverExample: FrameModel = {
  nodes: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 4, y: 0 },
  ],
  elements: [{ id: 1, startNode: 1, endNode: 2, E: 210e9, A: 0.02, I: 8e-5 }],
  supports: [{ nodeId: 1, type: 'fixed' }],
  nodalLoads: [{ nodeId: 2, fx: 0, fy: -20, moment: 0 }],
  uniformLoads: [],
}
