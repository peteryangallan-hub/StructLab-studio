import type { FrameModel } from '../fem/types'

export const portalFrameExample: FrameModel = {
  nodes: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 0, y: 3 },
    { id: 3, x: 4, y: 3 },
    { id: 4, x: 4, y: 0 },
  ],
  elements: [
    { id: 1, startNode: 1, endNode: 2, E: 210e9, A: 0.02, I: 8e-5 },
    { id: 2, startNode: 2, endNode: 3, E: 210e9, A: 0.02, I: 8e-5 },
    { id: 3, startNode: 3, endNode: 4, E: 210e9, A: 0.02, I: 8e-5 },
  ],
  supports: [
    { nodeId: 1, type: 'fixed' },
    { nodeId: 4, type: 'fixed' },
  ],
  nodalLoads: [{ nodeId: 2, fx: 15, fy: 0, moment: 0 }],
  uniformLoads: [{ elementId: 2, q: -8 }],
}
