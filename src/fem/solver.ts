import { assembleSystem } from './assembler'
import { solveLinearSystem } from './matrix'
import {
  buildElementEndForces,
  buildElementLocalDisplacements,
  buildNodeDisplacements,
  buildSupportReactions,
  calculateReactionVector,
} from './results'
import type { AnalysisResult, FrameModel } from './types'
import { FrameAnalysisError } from './types'

function validateModel(model: FrameModel): void {
  if (model.nodes.length === 0 || model.elements.length === 0) {
    throw new FrameAnalysisError('结构为空：请至少添加两个节点和一根杆件。')
  }

  const nodeIds = new Set<number>()
  for (const node of model.nodes) {
    if (nodeIds.has(node.id)) throw new FrameAnalysisError(`节点编号 ${node.id} 重复。`)
    if (![node.x, node.y].every(Number.isFinite)) throw new FrameAnalysisError(`节点 ${node.id} 坐标无效。`)
    nodeIds.add(node.id)
  }

  const elementIds = new Set<number>()
  for (const element of model.elements) {
    if (elementIds.has(element.id)) throw new FrameAnalysisError(`杆件编号 ${element.id} 重复。`)
    elementIds.add(element.id)
    if (!nodeIds.has(element.startNode) || !nodeIds.has(element.endNode)) {
      throw new FrameAnalysisError(`杆件 ${element.id} 引用了不存在的节点。`)
    }
    if (![element.E, element.A, element.I].every((value) => Number.isFinite(value) && value > 0)) {
      throw new FrameAnalysisError(`杆件 ${element.id} 的 E、A、I 必须为正数。`)
    }
    const start = model.nodes.find((node) => node.id === element.startNode)!
    const end = model.nodes.find((node) => node.id === element.endNode)!
    if (Math.hypot(end.x - start.x, end.y - start.y) <= 1e-12) {
      throw new FrameAnalysisError(`杆件 ${element.id} 长度为 0。`)
    }
  }

  for (const support of model.supports) {
    if (!nodeIds.has(support.nodeId)) throw new FrameAnalysisError(`支座引用了不存在的节点 ${support.nodeId}。`)
  }
  for (const load of model.nodalLoads) {
    if (!nodeIds.has(load.nodeId)) throw new FrameAnalysisError(`节点荷载引用了不存在的节点 ${load.nodeId}。`)
    if (![load.fx, load.fy, load.moment].every(Number.isFinite)) throw new FrameAnalysisError('节点荷载数值无效。')
  }
  for (const load of model.uniformLoads) {
    if (!elementIds.has(load.elementId)) throw new FrameAnalysisError(`均布荷载引用了不存在的杆件 ${load.elementId}。`)
    if (!Number.isFinite(load.q)) throw new FrameAnalysisError('均布荷载数值无效。')
  }
}

function getConstrainedDofs(model: FrameModel, nodeIndexById: Map<number, number>): Set<number> {
  const constrained = new Set<number>()
  for (const support of model.supports) {
    const base = nodeIndexById.get(support.nodeId)! * 3
    if (support.type !== 'roller') constrained.add(base)
    constrained.add(base + 1)
    if (support.type === 'fixed') constrained.add(base + 2)
  }
  return constrained
}

export function solveFrame(model: FrameModel): AnalysisResult {
  validateModel(model)
  const assembled = assembleSystem(model)
  const constrainedDofs = getConstrainedDofs(model, assembled.nodeIndexById)
  const unconstrainedDofs = Array.from({ length: model.nodes.length * 3 }, (_, index) => index).filter(
    (dof) => !constrainedDofs.has(dof),
  )
  const stiffnessScale = Math.max(1, ...assembled.stiffness.flat().map(Math.abs))
  const inactiveTolerance = stiffnessScale * 1e-14
  const inactiveDofs = new Set(unconstrainedDofs.filter((dof) =>
    assembled.stiffness[dof].every((value) => Math.abs(value) <= inactiveTolerance),
  ))
  const loadScale = Math.max(1, ...assembled.load.map(Math.abs))
  if ([...inactiveDofs].some((dof) => Math.abs(assembled.load[dof]) > loadScale * 1e-12)) {
    throw new FrameAnalysisError('结构无法求解：荷载作用在无刚度自由度上。请检查杆端释放或结构约束。')
  }
  // A released member rotation is independent of the node rotation. When no
  // other member uses that nodal rotation, its assembled row is exactly idle;
  // omit that bookkeeping DOF rather than misclassifying it as a mechanism.
  const freeDofs = unconstrainedDofs.filter((dof) => !inactiveDofs.has(dof))

  const reducedStiffness = freeDofs.map((row) => freeDofs.map((column) => assembled.stiffness[row][column]))
  const reducedLoad = freeDofs.map((dof) => assembled.load[dof])

  let freeDisplacement: number[]
  try {
    freeDisplacement = solveLinearSystem(reducedStiffness, reducedLoad)
  } catch {
    throw new FrameAnalysisError('结构无法求解：整体刚度矩阵奇异。请检查支座约束、杆端释放或结构几何组成。')
  }

  const displacement = Array(model.nodes.length * 3).fill(0) as number[]
  freeDofs.forEach((dof, index) => {
    displacement[dof] = freeDisplacement[index]
  })
  if (!displacement.every(Number.isFinite)) {
    throw new FrameAnalysisError('计算失败：结构可能存在机构或约束不足。')
  }

  const reactionVector = calculateReactionVector(assembled.stiffness, displacement, assembled.load)
  return {
    displacements: buildNodeDisplacements(model, displacement),
    reactions: buildSupportReactions(model, reactionVector, assembled.nodeIndexById),
    elementEndForces: buildElementEndForces(assembled.elements, displacement),
    elementLocalDisplacements: buildElementLocalDisplacements(assembled.elements, displacement),
    displacementVector: displacement,
  }
}
