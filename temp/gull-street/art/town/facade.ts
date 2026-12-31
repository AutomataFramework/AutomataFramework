// Builds one outside wall: storeys of windows over a street level of shops, with the trim that catches low sun.
import type { Finish } from '../../src/paint.ts'
import { blocker, box, leaf, place, quad, tube, type Frame, type Triple } from './sheet.ts'

type Opening = { left: number; right: number; low: number; high: number }
type Shop = {
  kind: 'shop' | 'cafe' | 'garage' | 'plain' | 'hotel' | 'cinema'
  frame: Finish
  door: Finish
  awning?: Finish | [Finish, Finish]
  inside?: Finish
}
export type Style = {
  wall: Finish
  trim: Finish
  storeys: number
  /** Widest space one column of windows may take. */
  bay: number
  shop: Shop
  shutters?: Finish
  balconies?: boolean
  bands?: Finish
  top: 'cornice' | 'steps' | 'fins' | 'flat'
  seed: number
}
const streetLevel = 4
const storey = 3.1
export const heightOf = (style: Style) => streetLevel + (style.storeys - 1) * storey + 0.9

/** A repeatable scatter, so the town is the same every time it is built. */
export function scatter(seed: number) {
  let state = (seed * 2654435761) >>> 0 || 1
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return ((state >>> 8) & 0xffff) / 0x10000
  }
}

const rectangle = (wall: Frame, left: number, right: number, low: number, high: number, front = 0) =>
  [
    place(wall, [left, low, front]),
    place(wall, [right, low, front]),
    place(wall, [right, high, front]),
    place(wall, [left, high, front]),
  ] as const

function wallWithHoles(
  finish: Finish,
  wall: Frame,
  width: number,
  height: number,
  openings: readonly Opening[],
  depth: number,
) {
  const across = [...new Set([0, width, ...openings.flatMap(({ left, right }) => [left, right])])].toSorted(
    (a, b) => a - b,
  )
  const up = [...new Set([0, height, ...openings.flatMap(({ low, high }) => [low, high])])].toSorted((a, b) => a - b)
  for (let column = 0; column < across.length - 1; column += 1)
    for (let row = 0; row < up.length - 1; row += 1) {
      const left = across[column]!,
        right = across[column + 1]!,
        low = up[row]!,
        high = up[row + 1]!
      const open = openings.some((one) => left >= one.left && right <= one.right && low >= one.low && high <= one.high)
      if (!open) quad(finish, rectangle(wall, left, right, low, high), { cell: 1.6 })
    }
  for (const { left, right, low, high } of openings) {
    const point = (u: number, y: number, n: number) => place(wall, [u, y, n])
    quad(finish, [point(left, low, 0), point(right, low, 0), point(right, low, -depth), point(left, low, -depth)])
    quad(finish, [point(left, high, -depth), point(right, high, -depth), point(right, high, 0), point(left, high, 0)])
    quad(finish, [point(left, low, 0), point(left, low, -depth), point(left, high, -depth), point(left, high, 0)])
    quad(finish, [point(right, low, -depth), point(right, low, 0), point(right, high, 0), point(right, high, -depth)])
  }
}

function sash(wall: Frame, { left, right, low, high }: Opening, style: Style, roll: () => number) {
  const middle = (left + right) / 2,
    wide = right - left,
    tall = high - low
  const depth = -0.13
  const bar = 0.065
  for (const side of [left + bar / 2, right - bar / 2])
    box(style.trim, wall, [side, low + tall / 2, depth], [bar, tall, 0.07], { bevel: 0 })
  for (const level of [low + bar / 2, high - bar / 2, low + tall * 0.52])
    box(style.trim, wall, [middle, level, depth], [wide, bar, 0.07], { bevel: 0 })
  if (wide > 1.15) box(style.trim, wall, [middle, low + tall / 2, depth], [0.05, tall, 0.06], { bevel: 0 })
  quad('glass', rectangle(wall, left, right, low, high, -0.15))
  const lit = roll() < 0.3
  quad(lit ? 'windowWarm' : 'dark', rectangle(wall, left - 0.1, right + 0.1, low - 0.1, high + 0.1, -0.62))
  // Curtains hang at each side, or a blind comes part way down.
  if (roll() < 0.55)
    for (const [from, to] of [
      [left, left + wide * (0.2 + roll() * 0.12)],
      [right - wide * (0.2 + roll() * 0.12), right],
    ] as const)
      pleats('curtain', wall, from, to, low, high, -0.3)
  else quad('curtain', rectangle(wall, left, right, high - tall * (0.2 + roll() * 0.4), high, -0.22))
  // Sill and head.
  box(style.trim, wall, [middle, low - 0.05, 0.06], [wide + 0.24, 0.1, 0.2])
  box(style.trim, wall, [middle, high + 0.07, 0.03], [wide + 0.2, 0.14, 0.1])
  if (style.shutters)
    for (const side of [left - wide * 0.27, right + wide * 0.27]) {
      box(style.shutters, wall, [side, low + tall / 2, 0.03], [wide * 0.46, tall, 0.045])
      for (const level of [0.04, 0.5, 0.96])
        box(style.shutters, wall, [side, low + tall * level, 0.06], [wide * 0.46, 0.06, 0.025], { bevel: 0 })
    }
}

function pleats(finish: Finish, wall: Frame, from: number, to: number, low: number, high: number, front: number) {
  const folds = 6
  for (let fold = 0; fold < folds; fold += 1) {
    const point = (index: number, up: number) =>
      place(wall, [from + ((to - from) * index) / folds, up, front + (index % 2 ? 0.05 : -0.02)])
    quad(finish, [point(fold, low), point(fold + 1, low), point(fold + 1, high), point(fold, high)])
  }
}

function balcony(wall: Frame, middle: number, width: number, floor: number, trim: Finish) {
  box(trim, wall, [middle, floor - 0.08, 0.5], [width, 0.16, 1.05], { blocks: true })
  railing(wall, middle, width, floor, 0.98, 0.95, 'iron')
  for (const side of [-1, 1]) {
    box('iron', wall, [middle + (side * width) / 2 - side * 0.03, floor + 0.95, 0.5], [0.04, 0.04, 0.96], { bevel: 0 })
    for (let step = 0; step < 6; step += 1)
      box(
        'iron',
        wall,
        [middle + (side * width) / 2 - side * 0.03, floor + 0.47, 0.12 + step * 0.15],
        [0.018, 0.95, 0.018],
        { bevel: 0 },
      )
  }
}
function railing(
  wall: Frame,
  middle: number,
  width: number,
  floor: number,
  front: number,
  tall: number,
  finish: Finish,
) {
  box(finish, wall, [middle, floor + tall, front], [width, 0.045, 0.05], { bevel: 0.008 })
  box(finish, wall, [middle, floor + 0.09, front], [width, 0.03, 0.03], { bevel: 0 })
  const count = Math.round(width / 0.15)
  for (let index = 0; index <= count; index += 1)
    box(finish, wall, [middle - width / 2 + (width * index) / count, floor + tall / 2, front], [0.018, tall, 0.018], {
      bevel: 0,
    })
}

function awning(
  wall: Frame,
  left: number,
  right: number,
  high: number,
  reach: number,
  cloth: Finish | [Finish, Finish],
) {
  const wide = right - left
  const stripes = typeof cloth === 'string' ? 1 : Math.max(5, Math.round(wide / 0.42) | 1)
  const drop = 0.75
  for (let index = 0; index < stripes; index += 1) {
    const finish = typeof cloth === 'string' ? cloth : cloth[index % 2]!
    const from = left + (wide * index) / stripes,
      to = left + (wide * (index + 1)) / stripes
    // The cloth sags a little between the wall and the bar.
    const curve = [0, 0.33, 0.66, 1].map((share): [number, number] => [
      share * reach,
      high - drop * share - 0.09 * Math.sin(share * Math.PI),
    ])
    for (let step = 0; step < 3; step += 1) {
      const [near, over] = curve[step]!,
        [far, under] = curve[step + 1]!
      leaf(
        finish,
        [
          place(wall, [from, under, far]),
          place(wall, [to, under, far]),
          place(wall, [to, over, near]),
          place(wall, [from, over, near]),
        ],
        { cell: 0.8 },
      )
    }
    // Scalloped edge.
    const parts = 6
    for (let part = 0; part < parts; part += 1) {
      const edge = (share: number): Triple => {
        const u = from + (to - from) * share
        return place(wall, [u, high - drop - 0.16 - 0.08 * Math.sin(share * Math.PI), reach + 0.015])
      }
      const one = part / parts,
        two = (part + 1) / parts
      leaf(finish, [
        edge(one),
        edge(two),
        place(wall, [from + (to - from) * two, high - drop, reach]),
        place(wall, [from + (to - from) * one, high - drop, reach]),
      ])
    }
  }
  quad('dark', rectangle(wall, left, right, high - 0.02, high + 0.02, 0.01), { blocks: false })
  tube(
    'steel',
    wall,
    [
      [left, high - drop + 0.01, reach - 0.02],
      [right, high - drop + 0.01, reach - 0.02],
    ],
    0.02,
    6,
  )
  for (const side of [left + 0.05, right - 0.05])
    tube(
      'steel',
      wall,
      [
        [side, high - drop - 0.35, 0.02],
        [side, high - drop, reach - 0.04],
      ],
      0.014,
      5,
    )
  quadBlocker(wall, left, right, high, reach, drop)
}
function quadBlocker(wall: Frame, left: number, right: number, high: number, reach: number, drop: number) {
  // Thin cloth shades the pavement under it like a solid slab.
  const corners = [
    place(wall, [left, high - drop, reach]),
    place(wall, [right, high - drop, reach]),
    place(wall, [right, high, 0]),
    place(wall, [left, high, 0]),
  ] as const
  blocker(...corners)
}

const doorTall = 2.5
function shopFront(wall: Frame, width: number, style: Style, roll: () => number) {
  const { frame, door, inside = 'room' } = style.shop
  const base = 0.15
  const head = 3.05
  const doorWide = 1.15
  const margin = 0.45
  const doorAt = width * (0.35 + roll() * 0.3)
  const openings: Opening[] = [{ left: margin, right: width - margin, low: base, high: head }]
  // The low wall under the glass.
  const stall = 0.55
  const spans: [number, number][] = [
    [margin, doorAt - doorWide / 2],
    [doorAt + doorWide / 2, width - margin],
  ]
  for (const [from, to] of spans) {
    const middle = (from + to) / 2,
      wide = to - from
    box(frame, wall, [middle, base + stall / 2, -0.05], [wide, stall, 0.12])
    const panes = Math.max(1, Math.round(wide / 1.7))
    for (let pane = 0; pane < panes; pane += 1) {
      const start = from + (wide * pane) / panes,
        end = from + (wide * (pane + 1)) / panes
      quad('glass', rectangle(wall, start, end, base + stall, head, -0.08))
      box(frame, wall, [start + 0.04, (base + stall + head) / 2, -0.06], [0.08, head - base - stall, 0.1], {
        bevel: 0.006,
      })
      box(frame, wall, [end - 0.04, (base + stall + head) / 2, -0.06], [0.08, head - base - stall, 0.1], {
        bevel: 0.006,
      })
    }
    box(frame, wall, [middle, head - 0.45, -0.06], [wide, 0.06, 0.09], { bevel: 0 })
    box(frame, wall, [middle, head - 0.04, -0.06], [wide, 0.08, 0.1], { bevel: 0 })
  }
  // The door stands a step inside.
  box(door, wall, [doorAt, base + 0.3, -0.12], [doorWide - 0.12, 0.6, 0.06])
  for (const side of [-1, 1])
    box(door, wall, [doorAt + side * (doorWide / 2 - 0.1), base + doorTall / 2, -0.12], [0.12, doorTall, 0.06])
  box(door, wall, [doorAt, base + doorTall - 0.08, -0.12], [doorWide - 0.12, 0.16, 0.06])
  quad(
    'glass',
    rectangle(
      wall,
      doorAt - doorWide / 2 + 0.15,
      doorAt + doorWide / 2 - 0.15,
      base + 0.6,
      base + doorTall - 0.16,
      -0.12,
    ),
  )
  quad('glass', rectangle(wall, doorAt - doorWide / 2, doorAt + doorWide / 2, base + doorTall, head, -0.1))
  tube(
    'brass',
    wall,
    [
      [doorAt + 0.36, base + 0.95, -0.07],
      [doorAt + 0.36, base + 0.95, -0.02],
      [doorAt + 0.36, base + 1.35, -0.02],
      [doorAt + 0.36, base + 1.35, -0.07],
    ],
    0.014,
    6,
  )
  room(wall, margin, width - margin, base, head, inside, roll)
  return openings
}

function room(wall: Frame, left: number, right: number, low: number, high: number, inside: Finish, roll: () => number) {
  const deep = 3.4
  const point = (u: number, y: number, n: number) => place(wall, [u, y, n])
  const options = { cell: 1.2 }
  quad(
    inside,
    [point(left, low, -deep), point(right, low, -deep), point(right, high, -deep), point(left, high, -deep)],
    options,
  )
  quad(
    inside,
    [point(left, low, -0.1), point(left, low, -deep), point(left, high, -deep), point(left, high, -0.1)],
    options,
  )
  quad(
    inside,
    [point(right, low, -deep), point(right, low, -0.1), point(right, high, -0.1), point(right, high, -deep)],
    options,
  )
  quad(
    'trim',
    [point(left, high, -deep), point(right, high, -deep), point(right, high, -0.1), point(left, high, -0.1)],
    options,
  )
  quad(
    'promenadeDark',
    [point(left, low, -0.1), point(right, low, -0.1), point(right, low, -deep), point(left, low, -deep)],
    options,
  )
  const wide = right - left
  for (let level = 0; level < 3; level += 1) {
    box('wood', wall, [left + wide / 2, low + 1 + level * 0.55, -deep + 0.18], [wide * 0.82, 0.04, 0.32], {
      blocks: false,
    })
    for (let at = left + wide * 0.12; at < right - wide * 0.12; at += 0.24 + roll() * 0.3) {
      const goods: Finish[] = ['awningRed', 'awningTeal', 'awningYellow', 'trim', 'mailbox', 'awningCream', 'brass']
      const tall = 0.16 + roll() * 0.24
      box(
        goods[Math.floor(roll() * goods.length)]!,
        wall,
        [at, low + 1.02 + level * 0.55 + tall / 2, -deep + 0.18],
        [0.1 + roll() * 0.13, tall, 0.16],
        { bevel: 0, blocks: false },
      )
    }
  }
  box('wood', wall, [left + wide * 0.5, low + 0.5, -deep + 1], [wide * 0.6, 1, 0.5], { blocks: false })
  box('trim', wall, [left + wide * 0.5, low + 1.02, -deep + 1], [wide * 0.63, 0.05, 0.58], { blocks: false })
  for (let lamp = 0; lamp < 3; lamp += 1)
    box('lampWarm', wall, [left + wide * (0.2 + lamp * 0.3), high - 0.06, -1.6], [0.7, 0.05, 0.16], {
      bevel: 0,
      blocks: false,
    })
}

function garageDoor(wall: Frame, width: number, style: Style): Opening[] {
  const wide = Math.min(5.4, width - 2.4)
  const left = width / 2 - wide / 2,
    right = width / 2 + wide / 2,
    high = 3.3
  // Open and lit, because this is where the job ends.
  const deep = 6.4
  const point = (u: number, y: number, n: number) => place(wall, [u, y, n])
  const options = { cell: 1.2 }
  quad(
    'trim',
    [point(left, 0.02, -deep), point(right, 0.02, -deep), point(right, high, -deep), point(left, high, -deep)],
    options,
  )
  quad(
    'trim',
    [point(left, 0.02, 0), point(left, 0.02, -deep), point(left, high, -deep), point(left, high, 0)],
    options,
  )
  quad(
    'trim',
    [point(right, 0.02, -deep), point(right, 0.02, 0), point(right, high, 0), point(right, high, -deep)],
    options,
  )
  quad(
    'trim',
    [point(left, high, -deep), point(right, high, -deep), point(right, high, 0), point(left, high, 0)],
    options,
  )
  quad(
    'pavement',
    [point(left, 0.02, 0), point(right, 0.02, 0), point(right, 0.02, -deep), point(left, 0.02, -deep)],
    options,
  )
  for (let slat = 0; slat < 5; slat += 1)
    box('shutterGrey', wall, [width / 2, high - 0.07 - slat * 0.13, -0.16], [wide, 0.12, 0.05], { bevel: 0.012 })
  for (const side of [left - 0.09, right + 0.09]) box(style.trim, wall, [side, high / 2, 0.03], [0.18, high, 0.12])
  box(style.trim, wall, [width / 2, high + 0.12, 0.03], [wide + 0.36, 0.24, 0.14])
  box('wood', wall, [left + 0.4, 0.5, -deep + 1.6], [0.6, 0.95, 2.4], { blocks: false })
  for (let tool = 0; tool < 7; tool += 1)
    box(
      tool % 2 ? 'awningRed' : 'steel',
      wall,
      [left + 0.08, 1.5 + (tool % 3) * 0.3, -deep + 0.7 + tool * 0.33],
      [0.05, 0.26, 0.09],
      { bevel: 0, blocks: false },
    )
  for (const at of [0.3, 0.7])
    box('lampWarm', wall, [left + wide * at, high - 0.06, -deep / 2], [0.14, 0.06, 3], { bevel: 0, blocks: false })
  for (let tyre = 0; tyre < 3; tyre += 1)
    box('rubber', wall, [right - 0.45, 0.13 + tyre * 0.22, -deep + 0.6], [0.62, 0.2, 0.62], {
      bevel: 0.09,
      blocks: false,
    })
  return [{ left, right, low: 0, high }]
}

export function facade(wall: Frame, width: number, style: Style) {
  const roll = scatter(style.seed)
  const height = heightOf(style)
  const openings: Opening[] = []
  const { shop } = style
  if (shop.kind === 'garage') openings.push(...garageDoor(wall, width, style))
  else if (shop.kind !== 'plain') openings.push(...shopFront(wall, width, style, roll))
  const bays = Math.max(1, Math.round((width - 0.8) / style.bay))
  const pitch = (width - 0.8) / bays
  const windowWide = Math.min(1.45, pitch * (style.shutters ? 0.42 : 0.52))
  const windows: { opening: Opening; level: number; bay: number }[] = []
  for (let level = shop.kind === 'plain' ? 0 : 1; level < style.storeys; level += 1)
    for (let bay = 0; bay < bays; bay += 1) {
      const middle = 0.4 + pitch * (bay + 0.5)
      const floor = level ? streetLevel + (level - 1) * storey : 0.4
      const balconied = style.balconies && level > 0 && bay % 2 === 1
      const opening = {
        left: middle - windowWide / 2,
        right: middle + windowWide / 2,
        low: floor + (balconied ? 0.12 : 0.85),
        high: floor + 2.35,
      }
      windows.push({ opening, level, bay })
      openings.push(opening)
      if (balconied) balcony(wall, middle, Math.min(pitch * 0.92, 2.6), floor + 0.1, style.trim)
    }
  wallWithHoles(style.wall, wall, width, height, openings, 0.2)
  for (const { opening } of windows) sash(wall, opening, style, roll)
  // Plinth, fascia over the shop, and lines between storeys.
  if (shop.kind === 'plain') box(style.trim, wall, [width / 2, 0.32, 0.03], [width, 0.62, 0.08])
  if (shop.kind !== 'plain' && shop.kind !== 'garage') {
    box(shop.frame, wall, [width / 2, 3.42, 0.06], [width - 0.3, 0.62, 0.16])
    box(style.trim, wall, [width / 2, 3.78, 0.1], [width, 0.1, 0.3])
    for (const side of [0.22, width - 0.22]) box(shop.frame, wall, [side, 1.6, 0.05], [0.4, 3, 0.14])
  }
  if (style.bands)
    for (let level = 1; level < style.storeys; level += 1) {
      const floor = streetLevel + (level - 1) * storey
      for (const lift of [0.42, 0.56, 0.7])
        box(style.bands, wall, [width / 2, floor + lift, 0.035], [width, 0.055, 0.07], { bevel: 0.01 })
    }
  if (shop.awning) awning(wall, 0.5, width - 0.5, 3.02, 1.45, shop.awning)
  crown(wall, width, height, style)
}

function crown(wall: Frame, width: number, height: number, { trim, top, wall: body, bands }: Style) {
  if (top === 'cornice') {
    box(trim, wall, [width / 2, height - 0.1, 0.16], [width + 0.3, 0.2, 0.42], { blocks: true })
    box(trim, wall, [width / 2, height - 0.28, 0.09], [width + 0.12, 0.16, 0.24])
    const count = Math.round(width / 0.55)
    for (let index = 0; index < count; index += 1)
      box(trim, wall, [((index + 0.5) * width) / count, height - 0.46, 0.09], [0.16, 0.22, 0.2], { blocks: false })
  }
  if (top === 'steps')
    for (const [share, lift] of [
      [0.62, 0.55],
      [0.38, 1.05],
      [0.16, 1.5],
    ] as const) {
      box(body, wall, [width / 2, height + lift / 2, -0.18], [width * share, lift, 0.4])
      box(trim, wall, [width / 2, height + lift, -0.16], [width * share + 0.16, 0.1, 0.5])
    }
  if (top === 'fins')
    for (const shift of [-0.55, 0, 0.55]) {
      box(trim, wall, [width / 2 + shift, height - 1.6, 0.16], [0.16, 5.4 - Math.abs(shift) * 2, 0.34], {
        blocks: true,
      })
      box(bands ?? trim, wall, [width / 2 + shift, height + 1.15 - Math.abs(shift), 0.16], [0.24, 0.1, 0.42])
    }
  if (top !== 'cornice') box(trim, wall, [width / 2, height + 0.03, -0.1], [width + 0.08, 0.12, 0.42])
}

/** A thin roof tray with a parapet, plus the clutter that breaks the skyline. */
export function roof(x: number, z: number, wide: number, deep: number, height: number, seed: number) {
  const frame: Frame = { origin: [x, height, z], right: [1, 0, 0], out: [0, 0, 1] }
  const roll = scatter(seed)
  quad(
    'roof',
    [
      place(frame, [-wide / 2, -0.35, deep / 2]),
      place(frame, [wide / 2, -0.35, deep / 2]),
      place(frame, [wide / 2, -0.35, -deep / 2]),
      place(frame, [-wide / 2, -0.35, -deep / 2]),
    ],
    { cell: 3, blocks: true },
  )
  for (const [u, n, su, sn] of [
    [0, deep / 2 - 0.12, wide, 0.24],
    [0, -deep / 2 + 0.12, wide, 0.24],
    [wide / 2 - 0.12, 0, 0.24, deep],
    [-wide / 2 + 0.12, 0, 0.24, deep],
  ] as const)
    box('roof', frame, [u, -0.2, n], [su, 0.38, sn], { blocks: false, cell: 3 })
  box('steel', frame, [wide * (roll() - 0.5) * 0.5, 0.2, deep * (roll() - 0.5) * 0.5], [1.5, 1, 1.1])
  box('roof', frame, [wide * 0.26, 0.75, -deep * 0.2], [2, 2.2, 2])
  const mast = wide * (roll() - 0.5) * 0.7
  tube(
    'steel',
    frame,
    [
      [mast, -0.3, 0],
      [mast, 2.8, 0],
    ],
    0.02,
    5,
  )
  for (const level of [1.7, 2.1, 2.5])
    tube(
      'steel',
      frame,
      [
        [mast - 0.5, level, 0],
        [mast + 0.5, level, 0],
      ],
      0.01,
      4,
    )
}
