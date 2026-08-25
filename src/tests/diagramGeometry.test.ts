import { describe, expect, it } from 'vitest'
import { getDiagramOffsetDirection, getScreenLocalNormal } from '../utils/diagramGeometry'

describe('internal-force diagram local normal', () => {
  it('is perpendicular to a sloping member and points along screen local +y', () => {
    const normal = getScreenLocalNormal({ x: 0, y: 0 }, { x: 3, y: 4 })
    const screenTangent = { x: 3 / 5, y: -4 / 5 }
    expect(normal.x).toBeCloseTo(-4 / 5, 12)
    expect(normal.y).toBeCloseTo(-3 / 5, 12)
    expect(normal.x * screenTangent.x + normal.y * screenTangent.y).toBeCloseTo(0, 12)
    expect(Math.hypot(normal.x, normal.y)).toBeCloseTo(1, 12)
  })

  it('handles horizontal and vertical members consistently', () => {
    expect(getScreenLocalNormal({ x: 0, y: 0 }, { x: 4, y: 0 })).toEqual({ x: -0, y: -1 })
    expect(getScreenLocalNormal({ x: 0, y: 0 }, { x: 0, y: 3 })).toEqual({ x: -1, y: -0 })
  })

  it('draws positive sagging moment below a left-to-right horizontal member', () => {
    const normal = getScreenLocalNormal({ x: 0, y: 0 }, { x: 4, y: 0 })
    const positiveMomentScreenY = normal.y * getDiagramOffsetDirection('M')
    expect(positiveMomentScreenY).toBe(1)
    expect(getDiagramOffsetDirection('N')).toBe(1)
    expect(getDiagramOffsetDirection('V')).toBe(1)
  })
})
