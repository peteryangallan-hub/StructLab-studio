import type { FrameElement, FrameModel, FrameNode, NodalLoad, SupportType } from '../fem/types'
import type { AnalysisStatus, DefaultMemberProperties } from './types'

export class ModelEditError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ModelEditError'
  }
}

export const createEmptyModel = (): FrameModel => ({ nodes: [], elements: [], supports: [], nodalLoads: [], uniformLoads: [] })

export function findNodeNear(nodes: FrameNode[], point: { x: number; y: number }, tolerance = 1e-8): FrameNode | undefined {
  return nodes.find((node) => Math.hypot(node.x - point.x, node.y - point.y) <= tolerance)
}

export function addNode(model: FrameModel, point: { x: number; y: number }, tolerance = 1e-8) {
  const existing = findNodeNear(model.nodes, point, tolerance)
  if (existing) return { model, node: existing, created: false }
  const node = { id: Math.max(0, ...model.nodes.map((item) => item.id)) + 1, x: point.x, y: point.y }
  return { model: { ...model, nodes: [...model.nodes, node] }, node, created: true }
}

export function hasDuplicateMember(elements: FrameElement[], startNode: number, endNode: number): boolean {
  return elements.some((element) =>
    (element.startNode === startNode && element.endNode === endNode) ||
    (element.startNode === endNode && element.endNode === startNode),
  )
}

export function addMember(model: FrameModel, startNode: number, endNode: number, defaults: DefaultMemberProperties) {
  if (startNode === endNode) throw new ModelEditError('杆件起点和终点不能是同一节点。')
  if (!model.nodes.some((node) => node.id === startNode) || !model.nodes.some((node) => node.id === endNode)) {
    throw new ModelEditError('杆件只能连接已存在的节点。')
  }
  if (hasDuplicateMember(model.elements, startNode, endNode)) throw new ModelEditError('这两个节点之间已经存在杆件。')
  if (![defaults.E, defaults.A, defaults.I].every((value) => Number.isFinite(value) && value > 0)) {
    throw new ModelEditError('默认杆件 E、A、I 必须为正数。')
  }
  const element: FrameElement = {
    id: Math.max(0, ...model.elements.map((item) => item.id)) + 1,
    startNode,
    endNode,
    releaseStartMoment: false,
    releaseEndMoment: false,
    ...defaults,
  }
  return { model: { ...model, elements: [...model.elements, element] }, element }
}

export function updateNodeCoordinates(model: FrameModel, nodeId: number, point: { x: number; y: number }): FrameModel {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new ModelEditError('节点坐标必须为有效数值。')
  const duplicate = model.nodes.find((node) => node.id !== nodeId && Math.hypot(node.x - point.x, node.y - point.y) <= 1e-10)
  if (duplicate) throw new ModelEditError(`该位置已存在节点 ${duplicate.id}。`)
  const connected = model.elements.filter((element) => element.startNode === nodeId || element.endNode === nodeId)
  for (const element of connected) {
    const otherId = element.startNode === nodeId ? element.endNode : element.startNode
    const other = model.nodes.find((node) => node.id === otherId)!
    if (Math.hypot(other.x - point.x, other.y - point.y) <= 1e-10) throw new ModelEditError(`修改后会使杆件 ${element.id} 长度为 0。`)
  }
  return { ...model, nodes: model.nodes.map((node) => node.id === nodeId ? { ...node, ...point } : node) }
}

export function updateElementProperties(model: FrameModel, elementId: number, values: DefaultMemberProperties): FrameModel {
  if (![values.E, values.A, values.I].every((value) => Number.isFinite(value) && value > 0)) throw new ModelEditError('E、A、I 必须为正数。')
  return { ...model, elements: model.elements.map((element) => element.id === elementId ? { ...element, ...values } : element) }
}

export function setElementMomentReleases(model: FrameModel, elementId: number, releaseStartMoment: boolean, releaseEndMoment: boolean): FrameModel {
  return {
    ...model,
    elements: model.elements.map((element) => element.id === elementId
      ? { ...element, releaseStartMoment, releaseEndMoment }
      : element),
  }
}

export function setNodeSupport(model: FrameModel, nodeId: number, type: SupportType): FrameModel {
  return { ...model, supports: [...model.supports.filter((support) => support.nodeId !== nodeId), { nodeId, type }] }
}

export function removeNodeSupport(model: FrameModel, nodeId: number): FrameModel {
  return { ...model, supports: model.supports.filter((support) => support.nodeId !== nodeId) }
}

export function setNodeLoad(model: FrameModel, nodeId: number, values: Omit<NodalLoad, 'nodeId'>): FrameModel {
  const nodalLoads = model.nodalLoads.filter((load) => load.nodeId !== nodeId)
  if ([values.fx, values.fy, values.moment].some((value) => Math.abs(value) > 1e-12)) nodalLoads.push({ nodeId, ...values })
  return { ...model, nodalLoads }
}

export function setElementUniformLoad(model: FrameModel, elementId: number, q: number): FrameModel {
  const uniformLoads = model.uniformLoads.filter((load) => load.elementId !== elementId)
  if (Math.abs(q) > 1e-12) uniformLoads.push({ elementId, q })
  return { ...model, uniformLoads }
}

export function deleteNodeCascade(model: FrameModel, nodeId: number): FrameModel {
  const deletedElementIds = new Set(model.elements.filter((element) => element.startNode === nodeId || element.endNode === nodeId).map((element) => element.id))
  return {
    nodes: model.nodes.filter((node) => node.id !== nodeId),
    elements: model.elements.filter((element) => !deletedElementIds.has(element.id)),
    supports: model.supports.filter((support) => support.nodeId !== nodeId),
    nodalLoads: model.nodalLoads.filter((load) => load.nodeId !== nodeId),
    uniformLoads: model.uniformLoads.filter((load) => !deletedElementIds.has(load.elementId)),
  }
}

export function deleteElementCascade(model: FrameModel, elementId: number): FrameModel {
  return {
    ...model,
    elements: model.elements.filter((element) => element.id !== elementId),
    uniformLoads: model.uniformLoads.filter((load) => load.elementId !== elementId),
  }
}

export const markAnalysisAfterModelEdit = (status: AnalysisStatus): AnalysisStatus => status === 'valid' ? 'stale' : status
