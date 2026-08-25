import type { FrameNode } from '../fem/types'

export interface ModelPoint { x: number; y: number }
export interface ScreenPoint { x: number; y: number }
export interface ViewBounds { minX: number; maxX: number; minY: number; maxY: number }

export const DEFAULT_VIEW_BOUNDS: ViewBounds = { minX: 0, maxX: 10, minY: 0, maxY: 6 }

function getViewport(bounds: ViewBounds, width: number, height: number, padding: number) {
  const spanX = Math.max(bounds.maxX - bounds.minX, 1e-9)
  const spanY = Math.max(bounds.maxY - bounds.minY, 1e-9)
  const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY)
  const centerX = (bounds.minX + bounds.maxX) / 2
  const centerY = (bounds.minY + bounds.maxY) / 2
  return { scale, centerX, centerY }
}

/** Model coordinates use +Y up; SVG screen coordinates use +Y down. */
export function modelToScreen(point: ModelPoint, bounds: ViewBounds, width: number, height: number, padding: number): ScreenPoint {
  const viewport = getViewport(bounds, width, height, padding)
  return {
    x: width / 2 + (point.x - viewport.centerX) * viewport.scale,
    y: height / 2 - (point.y - viewport.centerY) * viewport.scale,
  }
}

export function screenToModel(point: ScreenPoint, bounds: ViewBounds, width: number, height: number, padding: number): ModelPoint {
  const viewport = getViewport(bounds, width, height, padding)
  return {
    x: viewport.centerX + (point.x - width / 2) / viewport.scale,
    y: viewport.centerY - (point.y - height / 2) / viewport.scale,
  }
}

export function snapPoint(point: ModelPoint, gridSize: number): ModelPoint {
  if (!Number.isFinite(gridSize) || gridSize <= 0) return point
  return {
    x: Math.round(point.x / gridSize) * gridSize,
    y: Math.round(point.y / gridSize) * gridSize,
  }
}

export function fitModelBounds(nodes: FrameNode[]): ViewBounds {
  if (nodes.length === 0) return { ...DEFAULT_VIEW_BOUNDS }
  const xs = nodes.map((node) => node.x)
  const ys = nodes.map((node) => node.y)
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2
  const centerY = (Math.min(...ys) + Math.max(...ys)) / 2
  const spanX = Math.max(Math.max(...xs) - Math.min(...xs), 4)
  const spanY = Math.max(Math.max(...ys) - Math.min(...ys), 3)
  const margin = 0.18
  return {
    minX: centerX - spanX * (0.5 + margin),
    maxX: centerX + spanX * (0.5 + margin),
    minY: centerY - spanY * (0.5 + margin),
    maxY: centerY + spanY * (0.5 + margin),
  }
}

export function expandBoundsToInclude(bounds: ViewBounds, nodes: FrameNode[]): ViewBounds {
  if (nodes.length === 0) return bounds
  const xs = nodes.map((node) => node.x)
  const ys = nodes.map((node) => node.y)
  const outside = Math.min(...xs) < bounds.minX || Math.max(...xs) > bounds.maxX || Math.min(...ys) < bounds.minY || Math.max(...ys) > bounds.maxY
  return outside ? fitModelBounds(nodes) : bounds
}

export function getGridCoordinates(bounds: ViewBounds, gridSize: number): { xs: number[]; ys: number[] } {
  if (!Number.isFinite(gridSize) || gridSize <= 0) return { xs: [], ys: [] }
  const xStart = Math.ceil(bounds.minX / gridSize) * gridSize
  const yStart = Math.ceil(bounds.minY / gridSize) * gridSize
  const xs: number[] = []
  const ys: number[] = []
  for (let x = xStart; x <= bounds.maxX + 1e-10 && xs.length < 120; x += gridSize) xs.push(Number(x.toPrecision(12)))
  for (let y = yStart; y <= bounds.maxY + 1e-10 && ys.length < 120; y += gridSize) ys.push(Number(y.toPrecision(12)))
  return { xs, ys }
}
