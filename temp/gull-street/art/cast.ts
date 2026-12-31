// Writes one recipe for each person on the street. The framework's tailor cuts and sews them from these.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

type Station = { at: string | number; ease: number; drop?: number; turn?: readonly [number, number] }
type Trim = Record<string, unknown>
type Cloth = readonly [shell: string, lining: string, trim: string]
type Panel = {
  id: string
  on: string
  around: readonly [number, number]
  nu: number
  nv: number
  along: Station[]
  width?: number
}
type Seam = readonly [first: string, second: string, stitched?: boolean]
type Garment = {
  id: string
  slot: string
  weave: string
  cloth: Cloth
  panels: Panel[]
  seams?: Seam[]
  trims?: Trim[]
  hang?: number
  pattern?: string
}

const garment = ({ id, slot, weave, cloth, panels, seams = [], trims = [], hang, pattern = 'solid' }: Garment) => ({
  id,
  slot,
  worn: true,
  thickness: 0.004,
  cut: 'tailored',
  weave,
  trims: trims.map((trim, index) => ({ id: trim.kind + '-' + (index + 1), ...trim })),
  ...(hang && { hang }),
  pattern,
  fabric: { shell: cloth[0], lining: cloth[1], trim: cloth[2] },
  panels: panels.map((panel) => ({
    ...panel,
    along: panel.along.map((station, index) => ({ id: 'station-' + (index + 1), ...station })),
  })),
  seams: seams.map(([first, second, stitched], index) => ({
    id: 'join-' + (index + 1),
    join: [first, second],
    ...(stitched === false && { stitched }),
  })),
})
const sides = ['left', 'right'] as const
const mirror = (around: readonly [number, number], side: (typeof sides)[number]): [number, number] =>
  side === 'left' ? [...around] : [-around[0], -around[1]]

function trousers(
  cloth: Cloth,
  { weave = 'twill', to = 0.94, room = 0.012, hem = 0.026, cuff = 0.03, waist = -0.05, pockets = false } = {},
) {
  const leg = [
    { at: 0, ease: room },
    { at: to * 0.48, ease: (room + hem) / 2 },
    { at: to, ease: hem },
  ]
  return garment({
    id: 'trousers',
    slot: 'legs',
    weave,
    cloth,
    hang: 0.3,
    trims: sides.flatMap((side): Trim[] => [
      ...(cuff ? [{ kind: 'cuff', panels: ['outer-' + side, 'inner-' + side], height: cuff, lift: 0.006 }] : []),
      ...(pockets
        ? [{ kind: 'pocket', panel: 'outer-' + side, at: [0.5, 0.16], size: [0.1, 0.1], style: 'patch' }]
        : []),
    ]),
    panels: [
      ...sides.map((side) => ({
        id: 'hips-' + side,
        on: 'torso',
        around: mirror([0, 0.5], side),
        nu: 13,
        nv: 7,
        along: [
          { at: 'crotch', ease: room },
          { at: 'spine_01', ease: room * 0.8, drop: waist },
        ],
      })),
      ...sides.map((side) => ({
        id: 'outer-' + side,
        on: 'leg-' + side,
        around: mirror([-0.12, 0.62], side),
        nu: 13,
        nv: 22,
        along: leg,
      })),
      ...sides.map((side) => ({
        id: 'inner-' + side,
        on: 'leg-' + side,
        around: mirror([0.62, 0.88], side),
        nu: 5,
        nv: 22,
        along: leg,
      })),
    ],
    seams: [
      ['hips-left.u0', 'hips-right.u0'],
      ['hips-left.u1', 'hips-right.u1'],
      ['hips-left.v0', 'outer-left.v0', false],
      ['hips-right.v0', 'outer-right.v0', false],
      ['inner-left.v0', 'inner-right.v0', false],
      ['outer-left.u1', 'inner-left.u0'],
      ['outer-right.u1', 'inner-right.u0'],
      ['inner-left.u1', 'outer-left.u0', false],
      ['inner-right.u1', 'outer-right.u0', false],
    ],
  })
}
function shoes(cloth: Cloth, { laces = 5, cap = 0.075 } = {}) {
  return garment({
    id: 'shoes',
    slot: 'feet',
    weave: 'leather',
    cloth,
    trims: sides.flatMap((side): Trim[] => [
      { kind: 'sole', panel: 'upper-' + side, height: 0.024 },
      ...(cap ? [{ kind: 'toe-cap', panel: 'upper-' + side, length: cap }] : []),
      ...(laces ? [{ kind: 'laces', panel: 'upper-' + side, rows: laces }] : []),
    ]),
    panels: sides.map((side) => ({
      id: 'upper-' + side,
      on: 'foot-' + side,
      around: [-0.5, 0.5],
      nu: 19,
      nv: 27,
      along: [
        { at: 0, ease: 0.008, drop: 0.012 },
        { at: 1, ease: 0.008 },
      ],
    })),
    seams: sides.map((side) => ['upper-' + side + '.u0', 'upper-' + side + '.u1'] as const),
  })
}
type TopOptions = {
  id?: string
  slot?: string
  weave?: string
  /** Where the hem hangs from, and how far below that. */
  low?: string
  drop?: number
  room?: number
  /** How far along the arm the sleeve reaches, or nothing for none. */
  sleeve?: number
  sleeveRoom?: number
  /** How far the front stands open at the waist and at the neck. */
  open?: readonly [number, number]
  neckDrop?: number
  collar?: Trim
  buttons?: number
  trims?: Trim[]
  cuffs?: number
  hang?: number
  pattern?: string
}
function top(cloth: Cloth, options: TopOptions = {}) {
  const {
    id = 'shirt',
    slot = 'shirt',
    weave = 'plain',
    low = 'pelvis',
    drop = 0,
    room = 0.01,
    sleeve = 0,
    sleeveRoom = 0.018,
    open,
    neckDrop,
    collar,
    buttons,
    trims = [],
    cuffs = 0,
    hang = 0.3,
    pattern,
  } = options
  const trunk = (sign?: 1 | -1): Station[] => {
    const turn = (share: number): Pick<Station, 'turn'> =>
      sign && open ? { turn: [sign * (open[0] + (open[1] - open[0]) * share), sign * 0.25] } : {}
    return [
      { at: low, ease: room + 0.004, ...(drop && { drop }), ...turn(0) },
      { at: 'spine_02', ease: room, ...turn(0.05) },
      { at: 'spine_04', ease: room, ...turn(0.12) },
      { at: 'neck_01', ease: room * 0.6, ...(neckDrop && { drop: neckDrop }), ...turn(1) },
    ]
  }
  const sleeves = sleeve
    ? sides.map((side) => ({
        id: 'sleeve-' + side,
        on: 'arm-' + side,
        around: mirror([0.75, 1.75], side),
        nu: 15,
        nv: sleeve > 0.5 ? 24 : 12,
        along: [
          { at: 0, ease: room * 0.7 },
          { at: 0.12, ease: sleeveRoom },
          ...(sleeve > 0.5 ? [{ at: 0.5, ease: sleeveRoom * 1.1 }] : []),
          { at: sleeve, ease: sleeveRoom },
        ],
      }))
    : []
  return garment({
    id,
    slot,
    weave,
    cloth,
    hang,
    ...(pattern && { pattern }),
    trims: [
      ...(collar ? [{ kind: 'collar', panels: ['front-left', 'back', 'front-right'], ...collar }] : []),
      ...(buttons === undefined
        ? []
        : [{ kind: 'placket', panel: 'front-left', edge: 'u0', width: 0.03, from: 0.04, to: 0.88, buttons }]),
      ...(cuffs && sleeve
        ? sides.map((side) => ({ kind: 'cuff', panels: ['sleeve-' + side], height: cuffs, lift: 0.005 }))
        : []),
      ...trims,
    ],
    panels: [
      { id: 'front-left', on: 'torso', around: [0, 0.25], nu: 9, nv: 20, along: trunk(1) },
      { id: 'front-right', on: 'torso', around: [0, -0.25], nu: 9, nv: 20, along: trunk(-1) },
      { id: 'back', on: 'torso', around: [0.25, 0.75], nu: 17, nv: 20, along: trunk() },
      ...sleeves,
    ],
    seams: [
      ['front-left.u1', 'back.u0'],
      ['front-right.u1', 'back.u1'],
      ...(open ? [] : [['front-left.u0', 'front-right.u0', false] as const]),
      ...sleeves.map(({ id: name }) => [name + '.u0', name + '.u1'] as const),
    ],
  })
}
const skirt = (cloth: Cloth, to: number, flare: number, pattern = 'solid') =>
  garment({
    id: 'skirt',
    slot: 'skirt',
    weave: 'plain',
    cloth,
    pattern,
    panels: [
      {
        id: 'panel',
        on: 'skirt',
        around: [0, 1],
        nu: 33,
        nv: 14,
        along: [
          { at: 0, ease: 0.014 },
          { at: to * 0.4, ease: 0.02 + flare * 0.35 },
          { at: to, ease: 0.02 + flare },
        ],
      },
    ],
  })
const belt = (cloth: Cloth) =>
  garment({
    id: 'belt',
    slot: 'waist',
    weave: 'leather',
    cloth,
    hang: 0.3,
    trims: [{ kind: 'buckle', panel: 'band', at: [0.5, 0.5], lift: 0.003, size: [0.044, 0.038] }],
    panels: [
      {
        id: 'band',
        on: 'torso',
        around: [0.5, 1.5],
        nu: 33,
        nv: 4,
        along: [
          { at: 'spine_01', ease: 0.014, drop: -0.012 },
          { at: 'spine_01', ease: 0.019, drop: -0.016 },
          { at: 'spine_01', ease: 0.019, drop: -0.044 },
          { at: 'spine_01', ease: 0.014, drop: -0.048 },
        ],
      },
    ],
    seams: [['band.u0', 'band.u1', false]],
  })
const hat = (cloth: Cloth, brim: number, low = 0.56) =>
  garment({
    id: 'hat',
    slot: 'hat',
    weave: 'canvas',
    cloth,
    panels: [
      {
        id: 'crown',
        on: 'hat',
        around: [0, 1],
        nu: 33,
        nv: 14,
        along: [
          { at: low, ease: brim },
          { at: low + 0.025, ease: 0.022 },
          { at: 0.8, ease: 0.03 },
          { at: 0.93, ease: 0.046 },
          { at: 1, ease: 0.04 },
        ],
      },
    ],
  })

const crop = {
  id: 'swept-crop',
  part: 0.5,
  taper: 0.92,
  locks: 19,
  guide: [
    [0, 1, 0.2],
    [0.22, 1, 0.24],
    [0.4, 0.95, 0.5],
    [0.5, 0.96, 0.38],
    [0.62, 0.98, 0.5],
    [0.78, 1, 0.7],
    [1, 1.02, 0.76],
  ],
  lift: 0.12,
  wave: 0.9,
  flick: 0.13,
  sweep: 0.12,
  shag: 0.6,
}
const bob = {
  id: 'layered-bob',
  part: 0.35,
  taper: 0.94,
  locks: 20,
  guide: [
    [0, 1.04, 0.42],
    [0.2, 1.08, 0.48],
    [0.4, 1.16, 0.76],
    [0.5, 1.2, 1],
    [0.58, 1.2, 1.1],
    [0.75, 1.18, 1.16],
    [1, 1.12, 1.18],
  ],
  lift: 0.22,
  wave: 0.38,
  flick: 0.24,
  sweep: 0.55,
  shag: 0.4,
}
const short = {
  ...crop,
  id: 'close-crop',
  guide: [
    [0, 1, 0.12],
    [0.3, 1, 0.2],
    [0.5, 0.98, 0.3],
    [0.78, 1, 0.5],
    [1, 1, 0.55],
  ],
  lift: 0.06,
  flick: 0.05,
  shag: 0.3,
}
const long = {
  ...bob,
  id: 'long-waves',
  guide: [
    [0, 1.04, 0.5],
    [0.2, 1.1, 0.7],
    [0.4, 1.18, 1.2],
    [0.5, 1.22, 1.5],
    [0.58, 1.22, 1.6],
    [0.75, 1.2, 1.7],
    [1, 1.14, 1.75],
  ],
  wave: 0.7,
  sweep: 0.75,
}

type Person = {
  base: 'automata-boy' | 'automata-girl'
  skin?: string
  body: Record<string, number>
  face?: Record<string, number>
  hair: Record<string, unknown>
  colours: readonly [string, string]
  outfit: ReturnType<typeof garment>[]
}
const collar = { stand: 0.022, fall: 0.055, point: 0.035, spread: 0.3 }
const people: Record<string, Person> = {
  // The one you play: suede jacket, white tee, dark jeans.
  remy: {
    base: 'automata-boy',
    body: { height: 178, frame: 0.5, muscle: 0.5, shoulders: 0.62, hips: 0.45, posture: 0.62 },
    hair: crop,
    colours: ['#2a1c16', '#6a4430'],
    outfit: [
      trousers(['#2c3a55', '#1f2a3f', '#c08a4a'], { room: 0.008, hem: 0.018, cuff: 0.04 }),
      shoes(['#e8e0d0', '#8a8074', '#c94f3a'], { cap: 0.07 }),
      top(['#ece6d8', '#c9c2b2', '#f7f2e6'], {
        weave: 'knit',
        low: 'spine_01',
        drop: 0.06,
        room: 0.006,
        neckDrop: 0.022,
        hang: 0.5,
      }),
      top(['#b8612c', '#6b3417', '#d98a4a'], {
        id: 'jacket',
        slot: 'coat',
        weave: 'leather',
        low: 'pelvis',
        drop: -0.05,
        room: 0.018,
        sleeve: 0.95,
        sleeveRoom: 0.022,
        open: [0.045, 0.1],
        collar: { stand: 0.03, fall: 0.06, point: 0.04, spread: 0.5 },
        cuffs: 0.045,
        hang: 0.14,
        trims: [
          ...['front-left', 'front-right'].map((panel) => ({
            kind: 'pocket',
            panel,
            at: [0.55, 0.26],
            size: [0.018, 0.12],
            style: 'welt',
          })),
          { kind: 'seam', panel: 'back', from: [0, 0.78], to: [1, 0.78] },
          ...['front-left', 'back', 'front-right'].map((panel) => ({
            kind: 'cuff',
            panels: [panel],
            height: 0.04,
            lift: 0.004,
            edge: 'v0',
          })),
        ],
      }),
      belt(['#3b2a1e', '#241a12', '#c2a05a']),
    ],
  },
  // Runs the diner and owns the car.
  nettie: {
    base: 'automata-girl',
    skin: '#a8714f',
    body: { height: 167, frame: 0.58, muscle: 0.4, shoulders: 0.5, hips: 0.62, posture: 0.66 },
    hair: bob,
    colours: ['#1d1413', '#4b2f2a'],
    outfit: [
      shoes(['#f0e8da', '#9c9284', '#d8cdbb'], { cap: 0, laces: 3 }),
      top(['#2fa79a', '#1c6f67', '#f5eee0'], {
        low: 'spine_01',
        drop: 0.03,
        room: 0.008,
        sleeve: 0.24,
        sleeveRoom: 0.022,
        collar,
        buttons: 5,
        cuffs: 0.028,
        trims: [{ kind: 'pocket', panel: 'front-left', at: [0.5, 0.66], size: [0.07, 0.075], style: 'patch' }],
      }),
      skirt(['#2fa79a', '#1c6f67', '#f5eee0'], 0.5, 0.07),
      belt(['#f5eee0', '#cfc6b4', '#d9a441']),
    ],
  },
  // Sal's man, who wants the car back.
  brisk: {
    base: 'automata-boy',
    skin: '#d39a78',
    body: { height: 192, frame: 0.8, muscle: 0.7, shoulders: 0.9, hips: 0.6, posture: 0.5 },
    face: { jaw: 0.8, width: 0.7 },
    hair: short,
    colours: ['#15110f', '#3a2f2a'],
    outfit: [
      trousers(['#6b2f45', '#3c1826', '#a5607a'], { room: 0.012, hem: 0.024, cuff: 0.035 }),
      shoes(['#17120f', '#0c0a09', '#3a2a20'], { cap: 0.08 }),
      top(['#e9d9c0', '#b9a98f', '#f4e8d4'], {
        low: 'spine_01',
        drop: 0.05,
        room: 0.006,
        sleeve: 0.98,
        sleeveRoom: 0.01,
        collar,
      }),
      top(['#8f3d56', '#4f1e30', '#d49a6a'], {
        id: 'coat',
        slot: 'coat',
        weave: 'twill',
        low: 'pelvis',
        drop: 0.11,
        room: 0.02,
        sleeve: 0.95,
        sleeveRoom: 0.022,
        open: [0.012, 0.09],
        collar: { stand: 0.026, fall: 0.075, point: 0.05, spread: 0.6 },
        buttons: 2,
        cuffs: 0.04,
        hang: 0.12,
        trims: ['front-left', 'front-right'].map((panel) => ({
          kind: 'pocket',
          panel,
          at: [0.55, 0.3],
          size: [0.12, 0.045],
          style: 'flap',
        })),
      }),
      hat(['#cbb291', '#7d6a50', '#6b2b40'], 0.07),
    ],
  },
  // People out for the evening.
  june: {
    base: 'automata-girl',
    body: { height: 165, frame: 0.42, muscle: 0.35, shoulders: 0.45, hips: 0.55, posture: 0.66 },
    hair: long,
    colours: ['#7a4320', '#c98448'],
    outfit: [
      shoes(['#c65a3c', '#7a3524', '#e8b08a'], { cap: 0, laces: 2 }),
      top(['#f3ead6', '#cfc5af', '#e06a4c'], {
        low: 'spine_01',
        drop: 0.03,
        room: 0.006,
        sleeve: 0.2,
        sleeveRoom: 0.024,
        neckDrop: 0.03,
      }),
      skirt(['#e9b13f', '#a97a22', '#f6d58a'], 0.62, 0.11),
      hat(['#e6cf9c', '#b89f6b', '#c65a3c'], 0.12, 0.6),
    ],
  },
  abel: {
    base: 'automata-boy',
    skin: '#6e4530',
    body: { height: 182, frame: 0.55, muscle: 0.5, shoulders: 0.6, hips: 0.5, posture: 0.6 },
    hair: short,
    colours: ['#0f0c0b', '#2b2320'],
    outfit: [
      trousers(['#d9c7a0', '#a8976f', '#eadbb8'], { to: 0.46, room: 0.014, hem: 0.034, cuff: 0.03, pockets: true }),
      shoes(['#2b5d6b', '#1b3b44', '#e9dfc9'], { cap: 0.06 }),
      top(['#e2573f', '#9a3626', '#f8dba0'], {
        low: 'pelvis',
        drop: 0.03,
        room: 0.016,
        sleeve: 0.34,
        sleeveRoom: 0.028,
        open: [0.004, 0.05],
        collar: { ...collar, spread: 0.6 },
        buttons: 5,
        cuffs: 0.02,
        hang: 0.2,
        pattern: 'stripe',
      }),
    ],
  },
  wren: {
    base: 'automata-girl',
    skin: '#e3ab88',
    body: { height: 171, frame: 0.45, muscle: 0.45, shoulders: 0.5, hips: 0.48, posture: 0.6 },
    hair: { ...bob, id: 'sharp-bob', wave: 0.1, flick: 0.08, shag: 0.15 },
    colours: ['#141822', '#39445c'],
    outfit: [
      trousers(['#e8e0cf', '#b8b09f', '#f6f0e2'], { room: 0.012, hem: 0.05, cuff: 0.03, waist: -0.07 }),
      shoes(['#5a3a28', '#34221a', '#8a5f42'], { cap: 0.06 }),
      top(['#31507e', '#22385a', '#f2ead8'], {
        weave: 'knit',
        low: 'spine_01',
        drop: 0.05,
        room: 0.007,
        sleeve: 0.7,
        sleeveRoom: 0.012,
        neckDrop: 0.03,
        hang: 0.5,
        pattern: 'stripe',
      }),
      belt(['#b8612c', '#6b3417', '#d9a441']),
    ],
  },
  otto: {
    base: 'automata-boy',
    skin: '#e0a98a',
    body: { height: 171, frame: 0.72, muscle: 0.4, shoulders: 0.55, hips: 0.65, posture: 0.45 },
    hair: { ...crop, shag: 0.4 },
    colours: ['#8d8a86', '#d8d4cd'],
    outfit: [
      trousers(['#5b6047', '#3c4030', '#74795c'], { room: 0.014, hem: 0.026, cuff: 0.035 }),
      shoes(['#4d3325', '#241a14', '#6b4a33']),
      top(['#dfe6e2', '#a9b3ae', '#f3f7f4'], {
        low: 'spine_01',
        drop: 0.05,
        room: 0.007,
        sleeve: 0.6,
        sleeveRoom: 0.018,
        collar,
        cuffs: 0.05,
      }),
      top(['#8a6d3f', '#5b4627', '#b5945c'], {
        id: 'waistcoat',
        slot: 'coat',
        weave: 'twill',
        low: 'pelvis',
        drop: -0.04,
        room: 0.016,
        open: [0.006, 0.09],
        buttons: 4,
        hang: 0.14,
      }),
      hat(['#6f5a3a', '#463823', '#a98b58'], 0.05, 0.58),
    ],
  },
}

export const cast = Object.keys(people)
function writeCast(folder: string) {
  for (const [id, { base, skin = 'source', body, face, hair, colours, outfit }] of Object.entries(people)) {
    const recipe = {
      format: 4,
      id,
      kind: 'appearance3D',
      base,
      seed: 1,
      skin,
      body,
      face: { width: 0.5, jaw: 0.4, eyeSize: 0.6, eyeTilt: 0.7, browArch: 0.4, lips: 0.5, ...face },
      outfit,
      hair: { ...hair, base: colours[0], highlight: colours[1] },
    }
    writeFileSync(join(folder, id + '.json'), JSON.stringify(recipe, null, 2) + '\n')
  }
}
if (import.meta.main) writeCast(join(import.meta.dirname, '../public/content'))
