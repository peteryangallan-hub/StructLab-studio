import type { FrameModel } from '../fem/types'

export const simplySupportedBeamExample: FrameModel = {
  nodes: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 4, y: 0 },
    { id: 3, x: 8, y: 0 },
  ],
  elements: [
    { id: 1, startNode: 1, endNode: 2, E: 210e9, A: 0.02, I: 9e-5 },
    { id: 2, startNode: 2, endNode: 3, E: 210e9, A: 0.02, I: 9e-5 },
  ],
  supports: [
    { nodeId: 1, type: 'pinned' },
    { nodeId: 3, type: 'roller' },
  ],
  nodalLoads: [{ nodeId: 2, fx: 0, fy: -40, moment: 0 }],
  uniformLoads: [],
}
