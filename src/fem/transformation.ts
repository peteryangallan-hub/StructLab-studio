import { multiplyMatrices, transpose } from './matrix'
import type { Matrix } from './types'

export interface ElementGeometry {
  L: number
  c: number
  s: number
}

export function getElementGeometry(x1: number, y1: number, x2: number, y2: number): ElementGeometry {
  const dx = x2 - x1
  const dy = y2 - y1
  const L = Math.hypot(dx, dy)
  if (L <= 1e-12) throw new Error('ZERO_LENGTH_ELEMENT')
  return { L, c: dx / L, s: dy / L }
}

/** Maps global element displacements to local displacements: d_local = T d_global. */
export function getTransformationMatrix(c: number, s: number): Matrix {
  return [
    [c, s, 0, 0, 0, 0],
    [-s, c, 0, 0, 0, 0],
    [0, 0, 1, 0, 0, 0],
    [0, 0, 0, c, s, 0],
    [0, 0, 0, -s, c, 0],
    [0, 0, 0, 0, 0, 1],
  ]
}

export const transformStiffnessToGlobal = (localStiffness: Matrix, T: Matrix): Matrix =>
  multiplyMatrices(multiplyMatrices(transpose(T), localStiffness), T)
