import type { Level, Point } from '../types'

/** Editable outlines use alternating x,y pairs with an implicit closing edge. */
function polygon(coords: number[]): Point[] {
  if (coords.length < 6 || coords.length % 2) throw Error('Invalid rock outline')
  const points: Point[] = []
  for (let i = 0; i < coords.length; i += 2) points.push({ x: coords[i], y: coords[i + 1] })
  return points
}

export function defineLevel(level: Omit<Level, 'solids'> & { solids: number[][] }): Level {
  return { ...level, solids: level.solids.map(polygon) }
}
