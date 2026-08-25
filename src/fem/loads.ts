import { multiplyMatrixVector, transpose } from './matrix'
import type { Matrix, Vector } from './types'

/**
 * Consistent nodal load for a full-span uniform load q along local +y.
 * Local DOF order: [u1, v1, θ1, u2, v2, θ2].
 */
export function getUniformLoadEquivalentNodalForces(q: number, L: number): Vector {
  return [0, (q * L) / 2, (q * L ** 2) / 12, 0, (q * L) / 2, (-q * L ** 2) / 12]
}

/** Converts a local nodal force vector to the global coordinate system. */
export const transformLoadToGlobal = (localLoad: Vector, T: Matrix): Vector =>
  multiplyMatrixVector(transpose(T), localLoad)
