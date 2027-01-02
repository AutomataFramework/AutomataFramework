// Oti, a child in a patchwork quilt, and what each keepsake turns them into.
import { type Mark, type Part, type Point, type Pose, type Ramp, allWays, sculpt } from './sculpt.ts'

export const inks = {
  skin: ['#8a4a4d', '#d98a72', '#f3b592', '#ffd6b0'],
  hair: ['#1c2338', '#2b3b57', '#3f5a78', '#5b7f98'],
  mustard: ['#7a4524', '#c4822f', '#e8ae45', '#f8d372'],
  cream: ['#8a7f86', '#cfc0ad', '#eee0c4', '#fff6df'],
  rust: ['#5e2230', '#a13c3a', '#cb5c45', '#e88a62'],
  sage: ['#2f4a4a', '#54796a', '#7fa37f', '#aecb9a'],
  dusk: ['#2f345e', '#4d5b93', '#7184b8', '#a0b3d8'],
  shirt: ['#5a6a92', '#93a9c9', '#c3d6e6', '#eef7fb'],
  sock: ['#5e2230', '#b0343e', '#dc5349', '#f58a6b'],
  linen: ['#7d7694', '#b9b3cc', '#e4e0ea', '#ffffff'],
  brass: ['#5b3420', '#a86a2c', '#dca544', '#fbe08a'],
  iron: ['#1b1f33', '#2f3852', '#4b5775', '#7484a3'],
  tin: ['#4a5170', '#8088a6', '#b6bfd2', '#eef3f8'],
  wood: ['#4a2833', '#7e4a3c', '#ab7148', '#d3a06a'],
  flame: ['#f0913a', '#ffc45e', '#ffe59a', '#fffbe0'],
} as const satisfies Record<string, Ramp>

const patches = [inks.mustard, inks.cream, inks.rust, inks.dusk, inks.sage, inks.cream, inks.mustard, inks.dusk]
/** Squares of cloth run round the body and up it. */
const quilt = ([x, y, z]: Point): Ramp => {
  const round = Math.floor(((Math.atan2(x, z) + Math.PI) / (Math.PI * 2)) * 8 + 0.5)
  const up = Math.floor((y + 1) / 5.6)
  return patches[(((round * 3 + up * 5) % 8) + 8) % 8]!
}
const eyes: Record<string, string> = { k: '#20182c', w: '#fff6e8', r: '#e58a78' }

export type Step = { swing: number; lift: number; bob: number }
/** One still pose and six of a walk, then a blink. */
export const steps: readonly (Step & { shut?: boolean })[] = [
  { swing: 0, lift: 0, bob: 0 },
  ...Array.from({ length: 6 }, (_, index) => {
    const round = (index / 6) * Math.PI * 2
    return { swing: Math.sin(round), lift: Math.cos(round), bob: Math.abs(Math.cos(round)) * 2.4 - 0.4 }
  }),
  { swing: 0, lift: 0, bob: -0.4, shut: true },
]

const cloth = { ink: quilt, skin: 'quilt' } as const
function legs({ swing, lift }: Step, top = 10, stride = 6.8): Part[] {
  return [-1, 1].map((side): Part => {
    const [ahead, up] = [swing * side * stride, Math.max(0, lift * side) * 3.4]
    return {
      shape: 'limb',
      from: [side * 3.4, top, 0],
      to: [side * 3.7, 2.3 + up, ahead + 1.2],
      wide: [2.4, 2.9],
      ink: side > 0 ? inks.sock : inks.skin,
    }
  })
}
function face(y: number, shut = false): Mark[] {
  const rows = shut ? ['kk'] : ['kk', 'kk', 'kw']
  return [
    { at: [-4, y, 10.4], faces: [-0.25, 0, 1], rows, inks: eyes },
    { at: [4, y, 10.4], faces: [0.25, 0, 1], rows, inks: eyes },
    { at: [-6.6, y - 3, 9], faces: [-0.4, 0, 1], rows: ['rr'], inks: eyes },
    { at: [6.6, y - 3, 9], faces: [0.4, 0, 1], rows: ['rr'], inks: eyes },
  ]
}
function head(bob: number, hood = true, swing = 0): Part[] {
  const y = 32 + bob
  return [
    { shape: 'ball', at: [0, y - 0.4, 2.6], size: [8.8, 8.2, 8.4], ink: inks.skin },
    { shape: 'ball', at: [-3.4, y + 5.6, 5.6], size: [5.4, 3.4, 4.8], ink: inks.hair, skin: 'hair', lean: 0.35 },
    { shape: 'ball', at: [3.6, y + 5.4, 5.4], size: [5.2, 3.5, 4.8], ink: inks.hair, skin: 'hair', lean: -0.45 },
    { shape: 'ball', at: [-7.6, y + 1.4, 3], size: [2, 4.4, 3], ink: inks.hair, skin: 'hair' },
    { shape: 'ball', at: [7.6, y + 1.4, 3], size: [2, 4.4, 3], ink: inks.hair, skin: 'hair' },
    ...(hood
      ? ([
          { shape: 'ball', at: [0, y + 1.6, -2.4], size: [11, 11, 9.6], ...cloth },
          {
            shape: 'limb',
            from: [0.5, y + 8, -3],
            to: [3 - swing * 0.6, y + 15.4 - bob * 0.3, -5],
            wide: [6.4, 3],
            ...cloth,
          },
          {
            shape: 'limb',
            from: [3 - swing * 0.6, y + 15.4 - bob * 0.3, -5],
            to: [8.4 - swing * 1.8, y + 16.4 - bob * 1.1, -6.6],
            wide: [3, 1.4],
            ...cloth,
          },
          {
            shape: 'ball',
            at: [10.2 - swing * 2.4, y + 14.4 - bob * 1.7, -6.8],
            size: [2.5, 2.7, 2.5],
            ink: inks.rust,
          },
        ] satisfies Part[])
      : []),
  ]
}
function body({ swing, bob }: Step): Part[] {
  return [
    {
      shape: 'limb',
      from: [swing * 2, 9.8 + bob * 0.5, 0],
      to: [0, 21 + bob, -0.4],
      wide: [11, 6.4],
      hem: 9.6 + bob * 0.5,
      ...cloth,
    },
    { shape: 'limb', from: [0, 10, -5], to: [swing * -5, 6 + bob * 1.2, -11], wide: [6.4, 3.2], ...cloth },
    { shape: 'ball', at: [-2.4, 19.4 + bob, 7], size: [2.3, 2.2, 2.2], ink: inks.skin, skin: 'hand' },
    { shape: 'ball', at: [2.4, 19.4 + bob, 7], size: [2.3, 2.2, 2.2], ink: inks.skin, skin: 'hand' },
    {
      shape: 'limb',
      from: [swing * 2, 9.6, 2.2],
      to: [0, 14, 4.4],
      wide: [9.2, 4.6],
      hem: 8.2 + bob * 0.5,
      ink: inks.shirt,
    },
  ]
}
const plain = (step: Step & { shut?: boolean }): Pose => ({
  parts: [...legs(step), ...body(step), ...head(step.bob, true, step.swing)],
  marks: face(31.6 + step.bob, step.shut),
})

/** A lantern where the head was. */
const lamp = (step: Step): Pose => {
  const y = 32 + step.bob
  return {
    parts: [
      ...legs(step),
      ...body(step),
      { shape: 'ball', at: [0, y, 0], size: [8.4, 9.4, 8.4], ink: inks.flame, glows: true },
      { shape: 'limb', from: [0, y - 9, 0], to: [0, y - 10.6, 0], wide: [5.4, 6], ink: inks.iron, skin: 'cage' },
      {
        shape: 'limb',
        from: [0, y + 10, -1],
        to: [0, y + 14.6, -1],
        wide: [9.6, 2.4],
        hem: y + 7,
        ink: inks.iron,
        skin: 'cage',
      },
      { shape: 'ball', at: [0, y + 18, -1], size: [2.2, 2.2, 2.2], ink: inks.brass },
      ...[0, 1, 2, 3].map((side): Part => {
        const [x, z] = [Math.sin((side + 0.5) * (Math.PI / 2)) * 8.6, Math.cos((side + 0.5) * (Math.PI / 2)) * 8.6]
        return { shape: 'limb', from: [x, y - 8, z], to: [x, y + 8, z], wide: [0.8, 0.8], ink: inks.iron, skin: 'cage' }
      }),
    ],
  }
}
/** The quilt gone white, with two holes to see through. */
const sheet = (step: Step & { shut?: boolean }): Pose => {
  const y = 31 + step.bob
  const linen = { ink: inks.linen, skin: 'linen' } as const
  return {
    parts: [
      ...legs(step, 8),
      { shape: 'ball', at: [0, y, 0], size: [10.4, 10.6, 10], ...linen },
      { shape: 'limb', from: [0, 6, 0], to: [0, y - 4, 0], wide: [12.4, 9], hem: 6.4, ...linen },
      ...Array.from({ length: 7 }, (_, fold): Part => {
        const round = (fold / 7) * Math.PI * 2 + 0.2
        return {
          shape: 'limb',
          from: [Math.sin(round) * 7, 20, Math.cos(round) * 7],
          to: [Math.sin(round) * 12, 6.6 + (fold % 3) * 1.2, Math.cos(round) * 12 - step.swing * 3],
          wide: [2.4, 3.2],
          hem: 5 + (fold % 3) * 0.9,
          ...linen,
        }
      }),
    ],
    marks: [-1, 1].map((side) => ({
      at: [side * 5, y + 0.5, 9],
      faces: [side * 0.62, 0, 0.8],
      rows: step.shut ? ['...', 'kkk'] : ['.k.', 'kkk', 'kkk', 'kkk', '.k.'],
      inks: eyes,
    })),
  }
}
/** Two long legs of wood under the same Oti. */
const stilts = (step: Step & { shut?: boolean }): Pose => {
  const up = 34
  const raise = ([x, y, z]: Point): Point => [x, y + up, z]
  const lift = (part: Part): Part => {
    const over = patched(part, up)
    if (part.shape !== 'limb') return { ...part, at: raise(part.at), ...over }
    return {
      ...part,
      from: raise(part.from),
      to: raise(part.to),
      hem: part.hem === undefined ? 0 : part.hem + up,
      ...over,
    }
  }
  const lifted = [...body(step), ...head(step.bob, true, step.swing)].map(lift)
  return {
    parts: [
      ...lifted,
      ...[-1, 1].flatMap((side): Part[] => {
        const [ahead, high] = [step.swing * side * 9, Math.max(0, step.lift * side) * 5]
        const wood = { ink: inks.wood, skin: 'stilt' + side } as const
        return [
          { shape: 'limb', from: [side * 4, up + 11, 0], to: [side * 5, 1.6 + high, ahead], wide: [2, 1.7], ...wood },
          {
            shape: 'limb',
            from: [side * 4, 25 + high * 0.4, ahead * 0.4],
            to: [side * 7.5, 25 + high * 0.4, ahead * 0.4 + 2],
            wide: [1.6, 1.4],
            ...wood,
          },
        ]
      }),
    ],
    marks: face(31.6 + step.bob + up, step.shut),
  }
}
const patched = (part: Part, up: number) =>
  typeof part.ink === 'function' ? { ink: ([x, y, z]: Point) => quilt([x, y - up, z]) } : {}

/** Half as tall, under a thimble. */
const thimble = (step: Step & { shut?: boolean }): Pose => {
  const y = 13 + step.bob * 0.5
  const tin = ([, high]: Point): Ramp => (Math.floor(high) % 3 === 0 ? inks.iron : inks.tin)
  return {
    parts: [
      ...[-1, 1].map((side): Part => ({
        shape: 'limb',
        from: [side * 1.8, 4, 0],
        to: [side * 2, 1 + Math.max(0, step.lift * side) * 1.4, step.swing * side * 2.4],
        wide: [1.2, 1.3],
        ink: side > 0 ? inks.sock : inks.skin,
      })),
      { shape: 'limb', from: [0, 4.6, 0], to: [0, 9, 0], wide: [4.8, 3.4], ...cloth },
      { shape: 'ball', at: [0, y, 0.8], size: [4.8, 4.4, 4.6], ink: inks.skin },
      { shape: 'limb', from: [0, y + 3.4, 0], to: [0, y + 8.4, -0.4], wide: [5.4, 3.8], ink: tin, skin: 'tin' },
      { shape: 'limb', from: [0, y + 2.8, 0], to: [0, y + 3, 0], wide: [6, 6], ink: inks.tin, skin: 'tin' },
    ],
    marks: [-1, 1].map((side) => ({
      at: [side * 2, y - 0.6, 5.2],
      faces: [side * 0.25, 0, 1],
      rows: step.shut ? ['k'] : ['k', 'k'],
      inks: eyes,
    })),
  }
}
/** A bell with a child for a clapper. */
const bell = (step: Step & { shut?: boolean }): Pose => {
  const sway = step.swing * 1.2
  const brass = { ink: inks.brass, skin: 'brass' } as const
  return {
    parts: [
      ...legs(step, 8),
      { shape: 'limb', from: [0, 9, 0], to: [sway, 21, 0], wide: [10.4, 8.6], hem: 7, ...brass },
      { shape: 'limb', from: [0, 3, 0], to: [0, 12, 0], wide: [14.6, 9], hem: 7, ...brass },
      { shape: 'ball', at: [0, 5 + step.bob, 0], size: [3, 3, 3], ink: inks.iron },
      ...head(step.bob, false),
      { shape: 'ball', at: [0, 33.4 + step.bob, -2.6], size: [9.8, 9.6, 8.6], ink: inks.hair, skin: 'hair' },
      { shape: 'limb', from: [-3.5, 42 + step.bob, 0], to: [3.5, 42 + step.bob, 0], wide: [2.4, 2.4], ink: inks.rust },
    ],
    marks: face(31.6 + step.bob, step.shut),
  }
}

const forms = { plain, lamp, sheet, stilts, thimble, bell }
export const otiSheets = Object.fromEntries(
  Object.entries(forms).map(([name, make]) => {
    const size = name === 'stilts' ? 96 : name === 'thimble' ? 32 : 64
    return ['oti-' + name, () => sculpt(size, size - 6, allWays(steps.map(make)))]
  }),
)
