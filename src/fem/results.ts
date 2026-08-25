import { multiplyMatrixVector } from './matrix'
import { recoverReleasedLocalDisplacements } from './releases'
import type { ElementAssemblyData } from './assembler'
import type {
  ElementEndForce,
  ElementLocalDisplacement,
  FrameModel,
  Matrix,
  NodeDisplacement,
  SupportReaction,
  Vector,
} from './types'

export const buildNodeDisplacements = (model: FrameModel, displacement: Vector): NodeDisplacement[] =>
  model.nodes.map((node, index) => ({
    nodeId: node.id,
    ux: displacement[index * 3],
    uy: displacement[index * 3 + 1],
    rotation: displacement[index * 3 + 2],
  }))

export function buildSupportReactions(
  model: FrameModel,
  reactionVector: Vector,
  nodeIndexById: Map<number, number>,
): SupportReaction[] {
  return model.supports.map((support) => {
    const base = nodeIndexById.get(support.nodeId)! * 3
    return {
      nodeId: support.nodeId,
      rx: support.type === 'roller' ? null : reactionVector[base],
      ry: reactionVector[base + 1],
      moment: support.type === 'fixed' ? reactionVector[base + 2] : null,
    }
  })
}

/** Local end force = k_local d_local − consistent element load. */
export function recoverElementLocalDisplacement(element: ElementAssemblyData, displacement: Vector): Vector {
  const globalElementDisplacement = element.dofIndices.map((dof) => displacement[dof])
  const localNodalDisplacement = multiplyMatrixVector(element.transformation, globalElementDisplacement)
  return recoverReleasedLocalDisplacements(localNodalDisplacement, element.releaseData)
}

export function buildElementLocalDisplacements(elements: ElementAssemblyData[], displacement: Vector): ElementLocalDisplacement[] {
  return elements.map((element) => {
    const local = recoverElementLocalDisplacement(element, displacement)
    return {
      elementId: element.elementId,
      u1: local[0], v1: local[1], rotation1: local[2],
      u2: local[3], v2: local[4], rotation2: local[5],
    }
  })
}

export function buildElementEndForces(elements: ElementAssemblyData[], displacement: Vector): ElementEndForce[] {
  return elements.map((element) => {
    const localDisplacement = recoverElementLocalDisplacement(element, displacement)
    const elasticForce = multiplyMatrixVector(element.originalLocalStiffness, localDisplacement)
    const endForce = elasticForce.map((force, index) => force - element.originalLocalEquivalentLoad[index])
    return {
      elementId: element.elementId,
      N1: endForce[0],
      V1: endForce[1],
      M1: endForce[2],
      N2: endForce[3],
      V2: endForce[4],
      M2: endForce[5],
    }
  })
}

export const calculateReactionVector = (stiffness: Matrix, displacement: Vector, load: Vector): Vector =>
  multiplyMatrixVector(stiffness, displacement).map((value, index) => value - load[index])
