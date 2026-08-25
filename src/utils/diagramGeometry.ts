export interface DiagramPoint {
  x: number
  y: number
}

/**
 * Returns the unit normal of local +y in SVG screen coordinates.
 * World local +y is (-s, c); SVG reverses world y, hence (-s, -c).
 */
export function getScreenLocalNormal(start: DiagramPoint, end: DiagramPoint): DiagramPoint {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  if (length <= 1e-12) throw new Error('ZERO_LENGTH_ELEMENT')
  return { x: -dy / length, y: -dx / length }
}

/** Moment diagrams are drawn on the tension side: positive sagging is local -y. */
export function getDiagramOffsetDirection(result: 'N' | 'V' | 'M'): 1 | -1 {
  return result === 'M' ? -1 : 1
}
