// Everyone else who lives in the dream.
import { type Part, type Point, type Pose, type Ramp, type Sheet, allWays, bytes, sculpt } from './sculpt.ts'
import { type Step, inks, otiSheets, steps } from './oti.ts'

const bone: Ramp = ['#8d6f79', '#d3bfb8', '#f0e4d6', '#fffaf0']
const crimson: Ramp = ['#3d0f22', '#7c1d33', '#b32e3e', '#df5a50']
const dust: Ramp = ['#332f47', '#575270', '#827b98', '#b2a9bf']
const heronInk: Ramp = ['#1d2a47', '#34507a', '#5d86ab', '#9cc4d3']
const pale: Ramp = ['#6c7a9c', '#b6c5d8', '#e2ecef', '#ffffff']
const wing: Ramp = ['#54304a', '#94525c', '#c98a72', '#f0cfa0']
const dark: Ramp = ['#17121f', '#241c30', '#352a45', '#4d3f60']

/** A street lamp too young to stand still. */
const lampling = (step: Step): Pose => {
  const y = 20 + step.bob * 1.4
  return {
    parts: [
      ...[-1, 1].flatMap((side): Part[] => {
        const [ahead, up] = [step.swing * side * 3.6, Math.max(0, step.lift * side) * 2.4]
        return [
          {
            shape: 'limb',
            from: [side * 2, y - 8, 0],
            to: [side * 5, 6 + up, ahead * 0.5 + 2],
            wide: [1.3, 1.2],
            ink: inks.iron,
          },
          {
            shape: 'limb',
            from: [side * 5, 6 + up, ahead * 0.5 + 2],
            to: [side * 3.6, 1.4 + up, ahead],
            wide: [1.2, 1.2],
            ink: inks.iron,
          },
          { shape: 'ball', at: [side * 3.8, 1.4 + up, ahead + 1.6], size: [2, 1.3, 3], ink: inks.iron },
        ]
      }),
      { shape: 'limb', from: [0, y - 8.6, 0], to: [0, y - 6, 0], wide: [2.4, 5], ink: inks.iron, skin: 'iron' },
      { shape: 'ball', at: [0, y, 0], size: [6.4, 7, 6.4], ink: inks.flame, glows: true },
      {
        shape: 'limb',
        from: [0, y + 6.4, -0.6],
        to: [0, y + 10.6, -0.6],
        wide: [7.4, 1.6],
        hem: y + 5,
        ink: inks.iron,
        skin: 'iron',
      },
      { shape: 'ball', at: [0, y + 12.8, -0.6], size: [1.6, 1.6, 1.6], ink: inks.brass },
    ],
    marks: [-1, 1].map((side) => ({
      at: [side * 2.6, y, 6.4],
      faces: [side * 0.3, 0, 1],
      rows: ['b', 'b'],
      inks: { b: '#8a4a22' },
      glows: true,
    })),
  }
}

/** Taller than a house, asleep on one leg. Frame 1 has its eye open. */
const heron = (open: boolean): Pose => ({
  parts: [
    { shape: 'limb', from: [2, 62, 0], to: [4, 34, 2], wide: [2.4, 1.6], ink: dark },
    { shape: 'limb', from: [4, 34, 2], to: [0, 0, 0], wide: [2, 1.5], ink: dark },
    { shape: 'limb', from: [-4, 60, 2], to: [4, 48, 7], wide: [2.4, 1.6], ink: dark },
    { shape: 'ball', at: [-4, 76, 0], size: [27, 17, 15], lean: 0.35, ink: heronInk, skin: 'body' },
    { shape: 'limb', from: [-20, 70, 0], to: [-40, 54, -2], wide: [9, 2], ink: heronInk, skin: 'body' },
    {
      shape: 'ball',
      at: [-6, 78, 8],
      size: [22, 12, 10],
      lean: 0.5,
      ink: ['#142038', '#26406a', '#42688f', '#6d9ab8'],
    },
    { shape: 'limb', from: [14, 84, 4], to: [22, 98, 5], wide: [8, 5], ink: pale, skin: 'neck' },
    { shape: 'limb', from: [22, 98, 5], to: [12, 112, 5], wide: [5, 4], ink: pale, skin: 'neck' },
    { shape: 'limb', from: [12, 112, 5], to: [16, 122, 6], wide: [4, 4.6], ink: pale, skin: 'neck' },
    { shape: 'ball', at: [18, 124, 6], size: [8, 6, 6], ink: pale, skin: 'neck' },
    { shape: 'limb', from: [24, 122, 7], to: [40, 102, 11], wide: [3, 0.8], ink: inks.brass },
    { shape: 'limb', from: [12, 128, 4], to: [-4, 132, 2], wide: [2.4, 0.8], ink: heronInk },
  ],
  marks: [
    {
      at: [20, 125, 12],
      rows: open ? ['kkkk', 'kyyk', 'kyrk', 'kkkk'] : ['....', 'k..k', '.kk.', '....'],
      inks: { k: '#17121f', y: '#ffe59a', r: '#a13c3a' },
      glows: open,
    },
  ],
})

const paleWood: Ramp = ['#7d5344', '#bd8d62', '#e2be8b', '#f8e4b8']
const wicker: Ramp = ['#4a2f3a', '#7a4f45', '#a9785a', '#cfa477']
/** A clothes peg with somewhere to be. It has no face, and it never looks for one. */
const peg = (step: Step): Pose => {
  const lift = step.bob * 1.2
  const y = (height: number) => height + lift
  return {
    parts: [
      ...[-1, 1].map((side): Part => {
        const up = Math.max(0, step.lift * side) * 4
        return {
          shape: 'box',
          at: [side * 5, 22 + up, step.swing * side * 4],
          size: [3.6, 20, 4],
          round: 1,
          ink: paleWood,
          skin: 'leg' + side,
        }
      }),
      { shape: 'box', at: [0, y(50), 0], size: [8.8, 12, 4.8], round: 1.4, ink: paleWood, skin: 'peg' },
      { shape: 'limb', from: [0, y(60), 0], to: [0, y(65), 0], wide: [5, 3.6], ink: paleWood, skin: 'peg' },
      { shape: 'ball', at: [0, y(71), 0], size: [7.6, 7.2, 7.4], ink: paleWood },
      ...[42, 45, 48].map((height): Part => ({
        shape: 'box',
        at: [0, y(height), 0],
        size: [9.8, 1, 5.8],
        round: 0.8,
        ink: inks.tin,
      })),
      {
        shape: 'box',
        at: [0, y(41), 13],
        size: [10, 5, 5.4],
        round: 1.2,
        ink: ([x, up]) => ((Math.floor(x / 2.4) + Math.floor(up / 2)) % 2 ? wicker : inks.wood),
        skin: 'basket',
      },
      { shape: 'ball', at: [-4, y(47), 13], size: [5.4, 3.6, 4.4], ink: inks.linen },
      { shape: 'ball', at: [4, y(46.6), 13], size: [5, 3, 4.4], ink: inks.rust },
    ],
  }
}

/** An eye out for a walk. */
const watcher = (step: Step & { shut?: boolean }): Pose => {
  const y = 34 + step.bob * 1.4
  const lid = step.shut ? y - 3 : y + 6
  return {
    parts: [
      ...[-1, 1].flatMap((side): Part[] => {
        const [ahead, up] = [step.swing * side * 7, Math.max(0, step.lift * side) * 5]
        return [
          {
            shape: 'limb',
            from: [side * 3, y - 10, 0],
            to: [side * 4.4, 3 + up, ahead],
            wide: [1.3, 1.2],
            ink: crimson,
          },
          { shape: 'ball', at: [side * 4.6, 2.2 + up, ahead + 2], size: [3, 2.2, 4.6], ink: dark },
        ]
      }),
      { shape: 'ball', at: [0, y, 0], size: [13, 13, 12.4], ink: bone },
      { shape: 'ball', at: [0, y, -0.8], size: [13.8, 13.8, 13.2], hem: lid, ink: crimson, skin: 'lid' },
      ...[-2, -1, 0, 1, 2].map((lash): Part => ({
        shape: 'limb',
        from: [lash * 4.4, lid + 1, 11 - Math.abs(lash) * 1.7],
        to: [lash * 6.2, lid + (step.shut ? -4 : 6), 15 - Math.abs(lash) * 1.8],
        wide: [1.1, 0.8],
        ink: dark,
      })),
    ],
    marks: step.shut
      ? []
      : [
          {
            at: [0, y - 1, 12.4],
            rows: ['..rrrr..', '.rRRRRr.', 'rRkkkkRr', 'rRkwkkRr', 'rRkkkkRr', 'rRkkkkRr', '.rRRRRr.', '..rrrr..'],
            inks: { r: '#7a5a1e', R: '#e2b03c', k: '#17121f', w: '#ffffff' },
          },
        ],
  }
}

const lump = (at: Point, size: number): Part => ({
  shape: 'ball',
  at,
  size: [size, size * 0.9, size],
  ink: dust,
  skin: 'dust',
})
/** What sweeps itself together under a bed. */
const hare = (step: Step & { shut?: boolean }): Pose => {
  const y = 8 + Math.max(0, step.swing) * 6
  return {
    parts: [
      lump([0, y, -2], 7.4),
      lump([-4, y - 2, -4], 4.6),
      lump([4, y - 1, -5], 5),
      lump([0, y + 5, 4], 5.6),
      ...[-1, 1].map((side): Part => ({
        shape: 'limb',
        from: [side * 2.4, y + 9, 3],
        to: [side * 4.4, y + 19 - Math.abs(step.swing) * 3, -1 - step.swing * 3],
        wide: [1.7, 2.1],
        ink: dust,
        skin: 'dust',
      })),
      ...[-1, 1].map((side): Part => ({
        shape: 'ball',
        at: [side * 3.4, y - 5, 2 - step.swing * 3],
        size: [2, 1.8, 3.4],
        ink: dust,
        skin: 'dust',
      })),
    ],
    marks: [-1, 1].map((side) => ({
      at: [side * 2.6, y + 5.4, 9],
      faces: [side * 0.4, 0, 1],
      rows: step.shut ? ['k'] : ['k', 'k'],
      inks: { k: '#fff4d0' },
      glows: true,
    })),
  }
}

const moth = (_: unknown, index: number): Pose => {
  const lift = [0, 9, 15, 7][index % 4]!
  return {
    parts: [
      { shape: 'limb', from: [0, 18, 2], to: [0, 36, 3], wide: [3.4, 4.6], ink: bone },
      { shape: 'ball', at: [0, 41, 4], size: [4.4, 4, 4], ink: wing },
      ...[-1, 1].flatMap((side): Part[] => [
        {
          shape: 'ball',
          at: [side * 14, 33 + lift * 0.4, 0],
          size: [13, 9, 1.6],
          lean: side * (0.35 + lift * 0.035),
          ink: ([x, y]) => ((Math.abs(x) - 15) ** 2 + (y - 34 - lift * 0.4) ** 2 < 14 ? dark : wing),
          skin: 'wing',
        },
        { shape: 'ball', at: [side * 9, 21 + lift * 0.2, -1], size: [8, 7, 1.4], lean: side * -0.4, ink: bone },
        { shape: 'limb', from: [side * 2, 44, 4], to: [side * 8, 52, 3], wide: [0.9, 0.8], ink: wing },
      ]),
    ],
    marks: [-1, 1].map((side) => ({ at: [side * 2.4, 41, 8], rows: ['k', 'k'], inks: { k: '#17121f' } })),
  }
}

/** One eye that grows on a tree. Nine frames look straight out, then round the clock from the right. */
const fruit = (x: number, y: number): Pose => ({
  parts: [
    { shape: 'ball', at: [0, 9, 0], size: [6, 6, 6], ink: bone },
    { shape: 'limb', from: [0, 14.6, -1], to: [0, 18, -1], wide: [1.6, 0.9], ink: crimson },
  ],
  marks: [
    { at: [x * 2.6, 9 + y * 2.6, 5.6], rows: ['.RR.', 'RkkR', 'RkkR', '.RR.'], inks: { R: '#c8372f', k: '#17121f' } },
  ],
})

/** The one in the Doll House has Oti's shape and none of the warmth. */
function otherOti(): Sheet {
  const sheet = otiSheets['oti-plain']!()
  const { rgba } = sheet.picture
  const cold = ['#17121f', '#3a2350', '#5d3f78', '#8f6c9c', '#cdb4cc'].map(bytes)
  for (let index = 0; index < rgba.length; index += 4) {
    if (!rgba[index + 3]) continue
    const value = (rgba[index]! * 0.3 + rgba[index + 1]! * 0.55 + rgba[index + 2]! * 0.15) / 255
    rgba.set(cold[value < 0.14 ? 0 : value < 0.44 ? 1 : value < 0.7 ? 2 : value < 0.92 ? 3 : 4]!, index)
  }
  return sheet
}

const front = (poses: readonly Pose[], turn = 0) => poses.map((pose) => ({ pose, turn }))
export const castSheets: Record<string, () => Sheet> = {
  lampling: () => sculpt(48, 42, allWays(steps.map(lampling))),
  heron: () => sculpt(152, 150, allWays([heron(false), heron(true)])),
  peg: () => sculpt(96, 88, allWays(steps.map(peg))),
  watcher: () => sculpt(64, 58, allWays(steps.map(watcher))),
  hare: () => sculpt(40, 35, allWays(steps.map(hare))),
  moth: () => sculpt(64, 60, allWays([0, 1, 2, 3].map(moth))),
  fruit: () =>
    sculpt(
      20,
      20,
      front([
        fruit(0, 0),
        ...Array.from({ length: 8 }, (_, index) =>
          fruit(Math.cos((index * Math.PI) / 4), Math.sin((index * Math.PI) / 4)),
        ),
      ]),
    ),
  'other-oti': otherOti,
}
