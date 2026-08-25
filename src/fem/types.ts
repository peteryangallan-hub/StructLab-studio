export type Matrix = number[][]
export type Vector = number[]

export interface FrameNode {
  id: number
  x: number // m
  y: number // m
}

export interface FrameElement {
  id: number
  startNode: number
  endNode: number
  E: number // Pa
  A: number // m²
  I: number // m⁴
  /** Member-level bending release at the local i end. Missing means rigid. */
  releaseStartMoment?: boolean
  /** Member-level bending release at the local j end. Missing means rigid. */
  releaseEndMoment?: boolean
}

export type SupportType = 'fixed' | 'pinned' | 'roller'

export interface Support {
  nodeId: number
  type: SupportType
}

/** User-facing load values. Forces are kN and moment is kN·m. */
export interface NodalLoad {
  nodeId: number
  fx: number
  fy: number
  moment: number
}

/** Full-span uniform load in the element local y direction, in kN/m. */
export interface UniformLoad {
  elementId: number
  q: number
}

export interface FrameModel {
  nodes: FrameNode[]
  elements: FrameElement[]
  supports: Support[]
  nodalLoads: NodalLoad[]
  uniformLoads: UniformLoad[]
}

export interface NodeDisplacement {
  nodeId: number
  ux: number // m
  uy: number // m
  rotation: number // rad
}

export interface SupportReaction {
  nodeId: number
  rx: number | null // N; null means the DOF is unrestrained
  ry: number | null // N
  moment: number | null // N·m
}

export interface ElementEndForce {
  elementId: number
  N1: number // N
  V1: number // N
  M1: number // N·m
  N2: number // N
  V2: number // N
  M2: number // N·m
}

export interface ElementLocalDisplacement {
  elementId: number
  u1: number
  v1: number
  rotation1: number
  u2: number
  v2: number
  rotation2: number
}

export interface AnalysisResult {
  displacements: NodeDisplacement[]
  reactions: SupportReaction[]
  elementEndForces: ElementEndForce[]
  elementLocalDisplacements: ElementLocalDisplacement[]
  displacementVector: Vector
}

export class FrameAnalysisError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FrameAnalysisError'
  }
}
