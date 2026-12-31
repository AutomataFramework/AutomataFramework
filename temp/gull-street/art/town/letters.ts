// Letters drawn as strokes on a grid four wide and six tall. Neon bends a tube along them, paint lays a flat bar.
import type { Finish } from '../../src/paint.ts'
import { box, tube, type Frame, type Triple } from './sheet.ts'

const strokes: Record<string, string> = {
  A: '00 04 26 44 40|02 42',
  B: '00 06 36 45 44 33 03|33 42 41 30 00',
  C: '45 36 16 05 01 10 30 41',
  D: '00 06 26 44 42 20 00',
  E: '46 06 00 40|03 33',
  F: '46 06 00|03 33',
  G: '45 36 16 05 01 10 30 41 43 23',
  H: '00 06|40 46|03 43',
  I: '20 26',
  J: '46 41 30 10 01',
  K: '00 06|46 03 40',
  L: '06 00 40',
  M: '00 06 23 46 40',
  N: '00 06 40 46',
  O: '10 01 05 16 36 45 41 30 10',
  P: '00 06 36 45 44 33 03',
  R: '00 06 36 45 44 33 03|23 40',
  S: '45 36 16 05 04 13 33 42 41 30 10 01',
  T: '06 46|26 20',
  U: '06 01 10 30 41 46',
  V: '06 20 46',
  W: '06 10 23 30 46',
  X: '00 46|06 40',
  Y: '06 23 46|23 20',
  Z: '06 46 00 40',
  "'": '26 24',
  '-': '13 33',
  '&': '40 05 16 25 02 11 20 42',
}
export function letters(
  words: string,
  wall: Frame,
  centre: Triple,
  tall: number,
  finish: Finish,
  style: 'neon' | 'paint',
  stacked = false,
) {
  const unitSize = tall / 6
  const pitch = unitSize * 5.6
  const count = words.length
  for (const [index, letter] of [...words].entries()) {
    const across = stacked ? centre[0] : centre[0] + (index - (count - 1) / 2) * pitch
    const up = stacked ? centre[1] + ((count - 1) / 2 - index) * tall * 1.28 : centre[1]
    for (const line of (strokes[letter] ?? '').split('|').filter(Boolean)) {
      const points = line
        .split(' ')
        .map((pair): Triple => [
          across + (Number(pair[0]) - 2) * unitSize,
          up + (Number(pair[1]) - 3) * unitSize,
          centre[2],
        ])
      // One piece for each straight run, long enough to fill the corner.
      const size = tall * (style === 'neon' ? 0.045 : 0.075)
      for (const [part, to] of points.slice(1).entries()) {
        const from = points[part]!
        const long = Math.hypot(to[0] - from[0], to[1] - from[1])
        const x = ((to[0] - from[0]) / long) * size * 0.7,
          y = ((to[1] - from[1]) / long) * size * 0.7
        tube(
          finish,
          wall,
          [
            [from[0] - x, from[1] - y, from[2]],
            [to[0] + x, to[1] + y, to[2]],
          ],
          size,
          style === 'neon' ? 7 : 4,
        )
      }
    }
  }
  return { wide: stacked ? unitSize * 5 : pitch * count, tall: stacked ? tall * 1.28 * count : tall }
}
/** Neon in front of a dark board, so the glow has something to stand against. */
export function neonBoard(
  words: string,
  wall: Frame,
  centre: Triple,
  tall: number,
  finish: Finish,
  board: Finish,
  edge: Finish,
  stacked = false,
) {
  const size = letters(words, wall, [centre[0], centre[1], centre[2] + 0.12], tall, finish, 'neon', stacked)
  const wide = size.wide + tall * 0.5,
    high = size.tall + tall * (stacked ? 0.2 : 0.6)
  box(board, wall, centre, [wide, high, 0.14], { bevel: 0.03 })
  const front = centre[2] + 0.085
  tube(
    edge,
    wall,
    [
      [centre[0] - wide / 2 + 0.05, centre[1] - high / 2 + 0.05, front],
      [centre[0] + wide / 2 - 0.05, centre[1] - high / 2 + 0.05, front],
      [centre[0] + wide / 2 - 0.05, centre[1] + high / 2 - 0.05, front],
      [centre[0] - wide / 2 + 0.05, centre[1] + high / 2 - 0.05, front],
    ],
    0.014,
    5,
    true,
  )
}
