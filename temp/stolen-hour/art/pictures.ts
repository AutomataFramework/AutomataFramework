import { colour, noise, picture, speck } from './canvas.ts'
import { paperMap, sea, side, townCanvas } from './ground.ts'
import { Canvas, mottled } from './paint.ts'
import { people, sheet } from './people.ts'
import { things } from './things.ts'

let painted: Canvas | undefined
/** The whole town takes a second to paint, so its three pictures share it. */
const town = () => (painted ??= townCanvas())

/** The sky over the rooftops north of the town, seen only on a tall screen. */
const sky = () =>
  picture(256, 176, (x, y) => {
    const roofs = 150 - Math.abs(((x * 3) % 128) - 64) * 0.3 - noise(Math.floor(x / 32), 1, 3) * 26
    if (y > roofs) return colour(y % 7 === 3 && speck(x >> 3, y >> 3) > 0.86 ? '#ffc45c' : '#2a2148')
    if (speck(x, y, 40) > 0.9985) return colour('#fff3dc')
    const bands = ['#231b46', '#2e2354', '#402c62', '#5a386c', '#7a4a74']
    return colour(bands[Math.min(4, Math.floor(y / 36 + noise(x / 20, y / 6, 8) * 0.7))]!)
  })
const woods = () => {
  const canvas = new Canvas(64, 64, mottled(['#22443c', '#28503f'], 6, 2))
  for (const [x, y] of [
    [8, 10],
    [30, 6],
    [52, 14],
    [18, 32],
    [42, 30],
    [60, 44],
    [4, 50],
    [30, 52],
  ] as const)
    canvas.disc(x, y, 11, 9, '#2f5a4c').disc(x - 2, y - 3, 7, 5, '#3a6d57')
  return canvas.png()
}

/** Every picture the game lists in public/automata.json, by file name. */
export const pictures: Record<string, () => Uint8Array> = {
  'market-picture': () => side(town(), 0),
  'docks-picture': () => side(town(), 1),
  'map-picture': () => paperMap(town()),
  'sky-picture': sky,
  woods,
  sea: () => picture(64, 64, sea),
  ...Object.fromEntries(Object.keys(people).map((name) => [`${name}-sheet`, () => sheet(name)])),
  ...things,
}
