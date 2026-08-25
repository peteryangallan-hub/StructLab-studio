import { getLocalStiffnessMatrix } from './frameElement'
import { getUniformLoadEquivalentNodalForces, transformLoadToGlobal } from './loads'
import { zeros } from './matrix'
import { applyFrameEndReleases, type FrameEndReleaseData } from './releases'
import { getElementGeometry, getTransformationMatrix, transformStiffnessToGlobal } from './transformation'
import type { FrameModel, Matrix, Vector } from './types'

export interface ElementAssemblyData {
  elementId: number
  dofIndices: number[]
  localStiffness: Matrix
  transformation: Matrix
  localEquivalentLoad: Vector
  originalLocalStiffness: Matrix
  originalLocalEquivalentLoad: Vector
  releaseData: FrameEndReleaseData | null
}

export interface AssembledSystem {
  stiffness: Matrix
  load: Vector
  nodeIndexById: Map<number, number>
  elements: ElementAssemblyData[]
}

export function assembleSystem(model: FrameModel): AssembledSystem {
  const nodeIndexById = new Map(model.nodes.map((node, index) => [node.id, index]))
  const dofCount = model.nodes.length * 3
  const stiffness = zeros(dofCount, dofCount)
  const load = Array(dofCount).fill(0) as Vector
  const elementData: ElementAssemblyData[] = []

  for (const nodalLoad of model.nodalLoads) {
    const nodeIndex = nodeIndexById.get(nodalLoad.nodeId)
    if (nodeIndex === undefined) continue
    load[nodeIndex * 3] += nodalLoad.fx * 1000
    load[nodeIndex * 3 + 1] += nodalLoad.fy * 1000
    load[nodeIndex * 3 + 2] += nodalLoad.moment * 1000
  }

  for (const element of model.elements) {
    const startIndex = nodeIndexById.get(element.startNode)!
    const endIndex = nodeIndexById.get(element.endNode)!
    const start = model.nodes[startIndex]
    const end = model.nodes[endIndex]
    const { L, c, s } = getElementGeometry(start.x, start.y, end.x, end.y)
    const originalLocalStiffness = getLocalStiffnessMatrix(element.E, element.A, element.I, L)
    const transformation = getTransformationMatrix(c, s)
    const dofIndices = [
      startIndex * 3,
      startIndex * 3 + 1,
      startIndex * 3 + 2,
      endIndex * 3,
      endIndex * 3 + 1,
      endIndex * 3 + 2,
    ]

    const q = model.uniformLoads
      .filter((uniformLoad) => uniformLoad.elementId === element.id)
      .reduce((sum, uniformLoad) => sum + uniformLoad.q * 1000, 0)
    const originalLocalEquivalentLoad = getUniformLoadEquivalentNodalForces(q, L)
    const release = applyFrameEndReleases(originalLocalStiffness, originalLocalEquivalentLoad, {
      start: element.releaseStartMoment ?? false,
      end: element.releaseEndMoment ?? false,
    })
    const localStiffness = release.condensedStiffness
    const localEquivalentLoad = release.condensedLoad
    const globalStiffness = transformStiffnessToGlobal(localStiffness, transformation)

    for (let localRow = 0; localRow < 6; localRow += 1) {
      for (let localColumn = 0; localColumn < 6; localColumn += 1) {
        stiffness[dofIndices[localRow]][dofIndices[localColumn]] += globalStiffness[localRow][localColumn]
      }
    }

    const globalEquivalentLoad = transformLoadToGlobal(localEquivalentLoad, transformation)
    dofIndices.forEach((globalDof, localDof) => {
      load[globalDof] += globalEquivalentLoad[localDof]
    })

    elementData.push({
      elementId: element.id,
      dofIndices,
      localStiffness,
      transformation,
      localEquivalentLoad,
      originalLocalStiffness,
      originalLocalEquivalentLoad,
      releaseData: release.releaseData,
    })
  }

  return { stiffness, load, nodeIndexById, elements: elementData }
}
