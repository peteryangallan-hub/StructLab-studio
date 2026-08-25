import type { Matrix, Vector } from './types'

export const zeros = (rows: number, columns: number): Matrix =>
  Array.from({ length: rows }, () => Array(columns).fill(0) as number[])

export const transpose = (matrix: Matrix): Matrix =>
  matrix[0].map((_, column) => matrix.map((row) => row[column]))

export const multiplyMatrices = (left: Matrix, right: Matrix): Matrix => {
  const result = zeros(left.length, right[0].length)
  for (let row = 0; row < left.length; row += 1) {
    for (let column = 0; column < right[0].length; column += 1) {
      for (let inner = 0; inner < right.length; inner += 1) {
        result[row][column] += left[row][inner] * right[inner][column]
      }
    }
  }
  return result
}

export const multiplyMatrixVector = (matrix: Matrix, vector: Vector): Vector =>
  matrix.map((row) => row.reduce((sum, value, index) => sum + value * vector[index], 0))

/** Gaussian elimination with partial pivoting; solves Kd = F without forming K⁻¹. */
export const solveLinearSystem = (matrix: Matrix, rhs: Vector): Vector => {
  const size = rhs.length
  if (size === 0) return []

  const augmented = matrix.map((row, index) => [...row, rhs[index]])
  const rowScales = matrix.map((row) => Math.max(...row.map(Math.abs), 1))

  for (let pivotColumn = 0; pivotColumn < size; pivotColumn += 1) {
    let pivotRow = pivotColumn
    let bestScaledPivot = Math.abs(augmented[pivotRow][pivotColumn]) / rowScales[pivotRow]
    for (let row = pivotColumn + 1; row < size; row += 1) {
      const scaledPivot = Math.abs(augmented[row][pivotColumn]) / rowScales[row]
      if (scaledPivot > bestScaledPivot) {
        pivotRow = row
        bestScaledPivot = scaledPivot
      }
    }

    if (!Number.isFinite(bestScaledPivot) || bestScaledPivot <= 1e-12) {
      throw new Error('SINGULAR_MATRIX')
    }

    if (pivotRow !== pivotColumn) {
      ;[augmented[pivotColumn], augmented[pivotRow]] = [augmented[pivotRow], augmented[pivotColumn]]
      ;[rowScales[pivotColumn], rowScales[pivotRow]] = [rowScales[pivotRow], rowScales[pivotColumn]]
    }

    for (let row = pivotColumn + 1; row < size; row += 1) {
      const factor = augmented[row][pivotColumn] / augmented[pivotColumn][pivotColumn]
      augmented[row][pivotColumn] = 0
      for (let column = pivotColumn + 1; column <= size; column += 1) {
        augmented[row][column] -= factor * augmented[pivotColumn][column]
      }
    }
  }

  const solution = Array(size).fill(0) as Vector
  for (let row = size - 1; row >= 0; row -= 1) {
    let remaining = augmented[row][size]
    for (let column = row + 1; column < size; column += 1) {
      remaining -= augmented[row][column] * solution[column]
    }
    solution[row] = remaining / augmented[row][row]
  }
  return solution
}
