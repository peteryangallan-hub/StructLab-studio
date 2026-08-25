import type { FrameModel } from '../fem/types'

/** Teaching example: external supports and member-end releases are separate. */
export const releasedSimplySupportedBeamExample: FrameModel = {
  nodes: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 8, y: 0 },
  ],
  elements: [{
    id: 1,
    startNode: 1,
    endNode: 2,
    E: 210e9,
    A: 0.02,
    I: 9e-5,
    releaseStartMoment: true,
    releaseEndMoment: true,
  }],
  supports: [
    { nodeId: 1, type: 'pinned' },
    { nodeId: 2, type: 'roller' },
  ],
  nodalLoads: [],
  uniformLoads: [{ elementId: 1, q: -10 }],
}
