import type { Matrix } from './types'

/**
 * Euler–Bernoulli 2D frame local stiffness matrix.
 * Local DOF order: [u1, v1, θ1, u2, v2, θ2].
 */
export function getLocalStiffnessMatrix(E: number, A: number, I: number, L: number): Matrix {
  const axial = (E * A) / L
  const bending12 = (12 * E * I) / L ** 3
  const bending6 = (6 * E * I) / L ** 2
  const bending4 = (4 * E * I) / L
  const bending2 = (2 * E * I) / L

  return [
    [axial, 0, 0, -axial, 0, 0],
    [0, bending12, bending6, 0, -bending12, bending6],
    [0, bending6, bending4, 0, -bending6, bending2],
    [-axial, 0, 0, axial, 0, 0],
    [0, -bending12, -bending6, 0, bending12, -bending6],
    [0, bending6, bending2, 0, -bending6, bending4],
  ]
}
