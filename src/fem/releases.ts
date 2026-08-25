import { solveLinearSystem, zeros } from './matrix'
import type { Matrix, Vector } from './types'

export interface MomentReleaseFlags {
  start: boolean
  end: boolean
}

export interface FrameEndReleaseData {
  retainedDofs: number[]
  releasedDofs: number[]
  /** Kqq^-1 pq in dq = Kqq^-1 pq - Kqq^-1 Kqr dr. */
  loadRotation: Vector
  /** Kqq^-1 Kqr, stored as released rows by retained columns. */
  retainedRotationInfluence: Matrix
}

export interface ReleasedElementMatrices {
  condensedStiffness: Matrix
  condensedLoad: Vector
  releaseData: FrameEndReleaseData | null
}

const RELEASE_DOF_START = 2
const RELEASE_DOF_END = 5

/**
 * Condenses member-end rotational DOFs while preserving a 6×6 assembly shape.
 *
 * The element convention is f = Kd - p. At a released end fq = 0, hence
 *   dq = Kqq^-1 (pq - Kqr dr)
 * and therefore
 *   fr = (Krr - Krq Kqq^-1 Kqr) dr
 *        - (pr - Krq Kqq^-1 pq).
 * Released rows/columns are embedded as zero because those member rotations
 * are independent of the corresponding global nodal rotations.
 */
export function applyFrameEndReleases(
  originalStiffness: Matrix,
  originalLoad: Vector,
  flags: MomentReleaseFlags,
): ReleasedElementMatrices {
  const releasedDofs = [
    ...(flags.start ? [RELEASE_DOF_START] : []),
    ...(flags.end ? [RELEASE_DOF_END] : []),
  ]
  if (releasedDofs.length === 0) {
    return {
      condensedStiffness: originalStiffness.map((row) => [...row]),
      condensedLoad: [...originalLoad],
      releaseData: null,
    }
  }

  if (originalStiffness.length !== 6 || originalStiffness.some((row) => row.length !== 6) || originalLoad.length !== 6) {
    throw new Error('杆端释放仅适用于 6×6 二维框架单元。')
  }

  const retainedDofs = Array.from({ length: 6 }, (_, index) => index).filter((dof) => !releasedDofs.includes(dof))
  const kqq = releasedDofs.map((row) => releasedDofs.map((column) => originalStiffness[row][column]))
  const pq = releasedDofs.map((dof) => originalLoad[dof])

  let loadRotation: Vector
  let retainedRotationInfluence: Matrix
  try {
    loadRotation = solveLinearSystem(kqq, pq)
    retainedRotationInfluence = releasedDofs.map(() => Array(retainedDofs.length).fill(0) as number[])
    retainedDofs.forEach((retainedDof, retainedIndex) => {
      const kqrColumn = releasedDofs.map((releasedDof) => originalStiffness[releasedDof][retainedDof])
      const solved = solveLinearSystem(kqq, kqrColumn)
      solved.forEach((value, releasedIndex) => {
        retainedRotationInfluence[releasedIndex][retainedIndex] = value
      })
    })
  } catch {
    throw new Error('杆端释放静力凝聚失败：局部释放子矩阵不可逆。')
  }

  const condensedStiffness = zeros(6, 6)
  const condensedLoad = Array(6).fill(0) as Vector
  retainedDofs.forEach((rowDof) => {
    retainedDofs.forEach((columnDof, retainedColumnIndex) => {
      const correction = releasedDofs.reduce(
        (sum, releasedDof, releasedIndex) => sum + originalStiffness[rowDof][releasedDof] * retainedRotationInfluence[releasedIndex][retainedColumnIndex],
        0,
      )
      condensedStiffness[rowDof][columnDof] = originalStiffness[rowDof][columnDof] - correction
    })
    const loadCorrection = releasedDofs.reduce(
      (sum, releasedDof, releasedIndex) => sum + originalStiffness[rowDof][releasedDof] * loadRotation[releasedIndex],
      0,
    )
    condensedLoad[rowDof] = originalLoad[rowDof] - loadCorrection
  })

  return {
    condensedStiffness,
    condensedLoad,
    releaseData: { retainedDofs, releasedDofs, loadRotation, retainedRotationInfluence },
  }
}

/** Restores independent released rotations before evaluating f = Kd - p. */
export function recoverReleasedLocalDisplacements(localNodalDisplacement: Vector, releaseData: FrameEndReleaseData | null): Vector {
  if (!releaseData) return [...localNodalDisplacement]
  const recovered = [...localNodalDisplacement]
  const retainedValues = releaseData.retainedDofs.map((dof) => localNodalDisplacement[dof])
  releaseData.releasedDofs.forEach((releasedDof, releasedIndex) => {
    const retainedContribution = releaseData.retainedRotationInfluence[releasedIndex]
      .reduce((sum, coefficient, retainedIndex) => sum + coefficient * retainedValues[retainedIndex], 0)
    recovered[releasedDof] = releaseData.loadRotation[releasedIndex] - retainedContribution
  })
  return recovered
}
