// Every surface in the town: a stock Modern material in the town's own colour.
type Stock =
  | 'stucco'
  | 'plaster'
  | 'brick'
  | 'concrete'
  | 'wood'
  | 'asphalt'
  | 'tile'
  | 'slate'
  | 'stone'
  | 'canvas'
  | 'shutter'
  | 'iron'
  | 'steel'
  | 'chrome'
  | 'rubber'
  | 'enamel'
  | 'glass'
  | 'glow'
  | 'brass'
  | 'cobble'
type Paint = {
  stock: Stock
  colour: string
  roughness?: number
  metallic?: number
  glow?: number
  opacity?: number
}

export const paints = {
  pink: { stock: 'stucco', colour: '#e39a8d' },
  mint: { stock: 'stucco', colour: '#9cc9b4' },
  cream: { stock: 'stucco', colour: '#ecd9b2' },
  sky: { stock: 'stucco', colour: '#8fb7cc' },
  lemon: { stock: 'stucco', colour: '#e8c777' },
  coral: { stock: 'stucco', colour: '#d9775c' },
  lilac: { stock: 'stucco', colour: '#b7a3c4' },
  white: { stock: 'stucco', colour: '#efe6d6' },
  sage: { stock: 'stucco', colour: '#a9b58c' },
  brick: { stock: 'brick', colour: '#a4583f' },
  buff: { stock: 'brick', colour: '#c79a6b' },
  trim: { stock: 'plaster', colour: '#f3ead9' },
  trimTeal: { stock: 'plaster', colour: '#2f7f83' },
  trimRed: { stock: 'plaster', colour: '#b83a32' },
  trimNavy: { stock: 'plaster', colour: '#2b3d5c' },
  road: { stock: 'asphalt', colour: '#55565c', roughness: 0.82 },
  pavement: { stock: 'concrete', colour: '#c0b19c' },
  curb: { stock: 'concrete', colour: '#d8cbb6' },
  promenade: { stock: 'tile', colour: '#d9b38c', roughness: 0.6 },
  promenadeDark: { stock: 'tile', colour: '#a8674e', roughness: 0.6 },
  roof: { stock: 'concrete', colour: '#8f8579' },
  seawall: { stock: 'concrete', colour: '#c9b99f' },
  sand: { stock: 'stucco', colour: '#e6c48f', roughness: 1 },
  line: { stock: 'concrete', colour: '#efe8da' },
  lineYellow: { stock: 'concrete', colour: '#e3a92f' },
  wood: { stock: 'wood', colour: '#8a5a38' },
  deck: { stock: 'wood', colour: '#b18a63' },
  bark: { stock: 'wood', colour: '#8d7355', roughness: 1 },
  door: { stock: 'wood', colour: '#2f6b66' },
  doorRed: { stock: 'wood', colour: '#9c3527' },
  shutterBlue: { stock: 'shutter', colour: '#4d7f98' },
  shutterGreen: { stock: 'shutter', colour: '#4c7a5c' },
  shutterGrey: { stock: 'shutter', colour: '#9aa3a8' },
  awningRed: { stock: 'canvas', colour: '#c4412f' },
  awningTeal: { stock: 'canvas', colour: '#2c8c8c' },
  awningCream: { stock: 'canvas', colour: '#f3e6cb' },
  awningYellow: { stock: 'canvas', colour: '#e5a32c' },
  iron: { stock: 'iron', colour: '#2d3338' },
  ironTeal: { stock: 'iron', colour: '#1f5f63' },
  steel: { stock: 'steel', colour: '#a9afb3' },
  chrome: { stock: 'chrome', colour: '#d9dde0' },
  brass: { stock: 'brass', colour: '#c79a4a' },
  rubber: { stock: 'rubber', colour: '#1d1e21' },
  hydrant: { stock: 'enamel', colour: '#d8412b' },
  mailbox: { stock: 'enamel', colour: '#2c5f9e' },
  enamelWhite: { stock: 'enamel', colour: '#ece7dc' },
  enamelTeal: { stock: 'enamel', colour: '#2a9d94' },
  enamelYellow: { stock: 'enamel', colour: '#f0b429' },
  glass: { stock: 'glass', colour: '#2c3f4a', roughness: 0.06, opacity: 0.42 },
  dark: { stock: 'plaster', colour: '#1b1d22', roughness: 0.9 },
  room: { stock: 'plaster', colour: '#c99e6e' },
  curtain: { stock: 'canvas', colour: '#d9cdb6' },
  leaf: { stock: 'canvas', colour: '#5d8a3a', roughness: 0.6 },
  leafDark: { stock: 'canvas', colour: '#3d6a34', roughness: 0.65 },
  bloom: { stock: 'canvas', colour: '#e0518a', roughness: 0.8 },
  terracotta: { stock: 'plaster', colour: '#b7603c' },
  hill: { stock: 'stucco', colour: '#6f7a5a', roughness: 1 },
  lampWarm: { stock: 'glow', colour: '#ffc985', glow: 5 },
  windowWarm: { stock: 'glow', colour: '#ffb060', glow: 1.6 },
  carPaint: { stock: 'enamel', colour: '#ffffff' },
  carTrim: { stock: 'plaster', colour: '#8a6a52' },
  carGlass: { stock: 'enamel', colour: '#101418' },
  carSeat: { stock: 'canvas', colour: '#efdcc0' },
  carWhite: { stock: 'rubber', colour: '#efe9dd' },
  carLens: { stock: 'glow', colour: '#fff1d0' },
  carTail: { stock: 'glow', colour: '#ff2412' },
  carDark: { stock: 'rubber', colour: '#141416' },
  carPlate: { stock: 'enamel', colour: '#f2c33a' },
  neonPink: { stock: 'glow', colour: '#ff3d7f', glow: 20 },
  neonTeal: { stock: 'glow', colour: '#2df5d8', glow: 15 },
  neonAmber: { stock: 'glow', colour: '#ff9a2e', glow: 18 },
  neonRed: { stock: 'glow', colour: '#ff3322', glow: 20 },
} as const satisfies Record<string, Paint>
export type Finish = keyof typeof paints
export const paintOf = (finish: Finish): Paint => paints[finish]
