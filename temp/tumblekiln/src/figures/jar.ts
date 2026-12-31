// The brittle jar that stands in the way.
import { hex, shaper } from './shape.ts'

const [cobalt, milk, clay] = [hex('#2f63c4'), hex('#fbf6e8'), hex('#d27a55')]
export function jarMesh() {
  const made = shaper()
  const rows = [
    [0, 0.42],
    [0.1, 0.46],
    [0.35, 0.72],
    [0.75, 0.95],
    [1.15, 1.02],
    [1.5, 0.92],
    [1.8, 0.66],
    [2, 0.48],
    [2.1, 0.46],
    [2.2, 0.55],
    [2.26, 0.56],
    [2.28, 0.46],
    [2.1, 0.38],
  ] as const
  made.pot(
    { x: 0, y: 0, z: 0 },
    rows,
    () => [[0, 1]],
    (across, along) => {
      if (along < 0.2) return clay
      const wave = Math.abs(((across * 8) % 1) - 0.5) * 2
      return (along > 0.36 && along < 0.52 && wave > 0.4) || along > 0.72 ? milk : cobalt
    },
    40,
  )
  return made.build()
}
