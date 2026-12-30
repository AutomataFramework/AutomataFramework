import { type Paint, blend, circle, clear, colour, cover, join, noise, oval, over, picture, smooth } from './canvas.ts'

/** The night garden's floor: mossy patches, a worn ring round the wick, and darkness under the trees. */
function ground(x: number, y: number): Paint {
  const reach = Math.hypot(x, y) * 512
  const patches = noise(x * 9 + 20, y * 9 + 20) * 0.65 + noise(x * 23, y * 23) * 0.35
  const deep = colour('#24485a')
  const moss = colour('#2e6262')
  const fern = colour('#3f7a68')
  let paint = blend(deep, moss, smooth(0.3, 0.55, patches))
  paint = blend(paint, fern, smooth(0.6, 0.72, patches) * 0.6)
  const edge = reach + (noise(x * 14, y * 14) - 0.5) * 26
  // Two worn paths: a round one at the wick, and one along the trees.
  const path = colour('#5f6f78')
  paint = blend(paint, path, 0.45 * smooth(12, 3, Math.abs(reach + (edge - reach) * 0.25 - 30)))
  paint = blend(paint, path, 0.16 * smooth(16, 6, Math.abs(edge - 150)))
  return blend(paint, colour('#0d1530'), smooth(168, 215, edge) * 0.86)
}

/** A round treetop seen from above, made of leafy lobes that catch the moon. */
function tree(seed: number, dark: string, light: string) {
  const lobes = Array.from({ length: 9 }, (_, index) => {
    const angle = (index / 9) * Math.PI * 2 + seed
    const reach = 0.42 + noise(seed * 7 + index, 3) * 0.16
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, size: 0.24 + noise(index, seed * 5) * 0.12 }
  })
  lobes.push({ x: 0.05, y: 0.02, size: 0.4 }, { x: -0.14, y: -0.16, size: 0.26 })
  return (x: number, y: number): Paint => {
    let paint: Paint = clear
    for (const [index, lobe] of lobes.entries()) {
      const wobble = (noise(x * 13 + index * 9, y * 13) - 0.5) * 0.07
      const across = x - lobe.x
      const down = y - lobe.y
      const distance = circle(across, down, lobe.size) + wobble
      const lit = smooth(0.35, -0.35, (across * 0.6 + down) / lobe.size + wobble * 6 - 0.35)
      const leaf = blend(colour(dark), colour(light), lit * (0.45 + (index / lobes.length) * 0.55))
      const rim = blend(leaf, colour('#070a1c'), cover(-distance - 0.045, 0.03) * 0.55)
      paint = over(paint, rim, cover(distance, 0.012))
    }
    return paint
  }
}

function tuft(x: number, y: number): Paint {
  let paint: Paint = clear
  for (const [index, lean] of [-0.55, -0.25, 0.05, 0.32, 0.6].entries()) {
    const height = 1.5 - Math.abs(lean) * 0.7
    const up = (0.8 - y) / height
    if (up < 0 || up > 1) continue
    const middle = lean * up * up * 1.1 + (index - 2) * 0.1
    const blade = Math.abs(x - middle) - 0.11 * (1 - up)
    paint = over(paint, blend(colour('#255a5a'), colour('#7fc08a'), up * 0.9), cover(blade, 0.03))
  }
  return paint
}

function flower(x: number, y: number): Paint {
  let paint = tuft(x * 1.3, y * 1.1 - 0.1)
  for (const [across, down, size] of [
    [-0.3, -0.35, 0.24],
    [0.28, -0.5, 0.28],
    [0.05, -0.05, 0.2],
  ] as const) {
    const angle = Math.atan2(y - down, x - across)
    const petals = size * (0.75 + 0.25 * Math.cos(angle * 5))
    const distance = Math.hypot(x - across, y - down) - petals
    paint = over(paint, colour('#a9b8ff'), cover(distance, 0.03))
    paint = over(paint, colour('#fff1c2'), cover(circle(x - across, y - down, size * 0.3), 0.03))
  }
  return paint
}

function stone(x: number, y: number): Paint {
  const distance = oval(x, y - 0.15, 0.8, 0.55) + (noise(x * 3 + 5, y * 3) - 0.5) * 0.2
  const lit = smooth(0.5, -0.5, y + x * 0.3)
  return over(clear, blend(colour('#343a63'), colour('#8d90b5'), lit), cover(distance, 0.04))
}

/** The wick's lantern: a stone foot, a brass cage and a pane that glows. */
function lantern(x: number, y: number): Paint {
  let paint = over(clear, colour('#0a0c1f', 0.5), cover(oval(x, y - 0.62, 0.62, 0.24), 0.12))
  paint = over(
    paint,
    blend(colour('#8d8aa8'), colour('#454a72'), smooth(0.4, 0.8, y)),
    cover(oval(x, y - 0.56, 0.5, 0.2), 0.02),
  )
  paint = over(paint, colour('#6a4a2c'), cover(Math.max(Math.abs(x) - 0.36, Math.abs(y - 0.42) - 0.09), 0.02))
  const glass = Math.max(Math.abs(x) - 0.31 - (y + 0.3) * 0.06, Math.abs(y + 0.04) - 0.42)
  paint = over(
    paint,
    blend(colour('#fff6d6'), colour('#ff9d3c'), smooth(0.05, 0.5, Math.hypot(x, (y - 0.05) * 0.8))),
    cover(glass, 0.02),
  )
  for (const bar of [-0.33, 0, 0.33])
    paint = over(paint, colour('#4d3420'), cover(Math.max(Math.abs(x - bar) - 0.028, Math.abs(y + 0.04) - 0.44), 0.015))
  const roof = Math.max(Math.abs(x) - 0.46 * smooth(-0.86, -0.42, y) - 0.05, Math.abs(y + 0.61) - 0.18)
  paint = over(paint, blend(colour('#d99a4e'), colour('#6a4a2c'), smooth(-0.8, -0.42, y)), cover(roof, 0.02))
  const ring = Math.abs(circle(x, y + 0.86, 0.1)) - 0.028
  return over(paint, colour('#d99a4e'), cover(ring, 0.015))
}

/** Soft white light, tinted where it is drawn. */
const glow = (x: number, y: number): Paint => [1, 1, 1, smooth(1, 0, Math.hypot(x, y)) ** 2]
const bead = (x: number, y: number): Paint => [1, 1, 1, cover(circle(x, y, 0.62), 0.34)]
const mote = (x: number, y: number): Paint => [1, 1, 1, cover(circle(x, y, 0.7), 0.25)]

function eyes(paint: Paint, x: number, y: number, light: string) {
  let made = paint
  for (const side of [-1, 1]) {
    made = over(made, colour(light, 0.4), cover(oval(x - side * 0.23, y + 0.14, 0.2, 0.24), 0.1))
    made = over(made, colour(light), cover(oval(x - side * 0.23, y + 0.14, 0.11, 0.16), 0.025))
  }
  return made
}

/** A drifting scrap of night: a hood, three trailing wisps and two pale eyes. */
function shade(x: number, y: number): Paint {
  let body = oval(x, y + 0.12, 0.62, 0.62)
  for (const [across, down] of [
    [-0.42, 0.52],
    [0, 0.66],
    [0.42, 0.52],
  ] as const)
    body = join(body, circle(x - across, y - down, 0.17), 0.22)
  const halo = over(clear, colour('#8f5cff', 0.42), cover(body - 0.13, 0.13))
  const skin = blend(colour('#9a6bf0'), colour('#3b1f73'), smooth(-0.7, 0.35, y + x * 0.25))
  const rimmed = blend(skin, colour('#d3b8ff'), cover(-body - 0.07, 0.05) * 0.6)
  return eyes(over(halo, rimmed, cover(body, 0.025)), x, y, '#f4f0ff')
}

/** A crimson beetle whose pincers point the way it runs, to the right. */
function snipper(x: number, y: number): Paint {
  let body = oval(x + 0.2, y, 0.56, 0.44)
  for (const side of [-1, 1]) {
    const pincer = Math.abs(circle(x - 0.36, y - side * 0.24, 0.3)) - 0.085
    body = Math.min(body, Math.max(pincer, 0.18 - x, side * -(y - side * 0.12)))
  }
  const halo = over(clear, colour('#ff2f5e', 0.42), cover(body - 0.12, 0.12))
  const shell = blend(colour('#ff7d8e'), colour('#9c1440'), smooth(-0.4, 0.4, y))
  let paint = over(halo, shell, cover(body, 0.025))
  paint = over(paint, colour('#4d0a26'), cover(Math.max(Math.abs(y) - 0.025, circle(x + 0.24, y, 0.42)), 0.02))
  for (const side of [-1, 1])
    paint = over(paint, colour('#fff1c2'), cover(circle(x - 0.16, y - side * 0.17, 0.085), 0.025))
  return paint
}

function firefly(x: number, y: number): Paint {
  let paint = over(clear, colour('#7dffc4', 0.35), cover(circle(x, y, 0.7), 0.3))
  for (const side of [-1, 1])
    paint = over(paint, colour('#d8fff0', 0.75), cover(oval(x - side * 0.36, y + 0.2, 0.34, 0.2), 0.04))
  return over(
    paint,
    blend(colour('#ffffff'), colour('#5fe3a4'), smooth(-0.1, 0.45, y)),
    cover(oval(x, y + 0.02, 0.2, 0.38), 0.03),
  )
}

/** A teardrop of flame, its point trailing left. */
function ember(x: number, y: number): Paint {
  const tail = smooth(-0.95, 0.25, x)
  const flame = Math.max(Math.abs(y) - 0.56 * tail * Math.sqrt(Math.max(0, 1 - smooth(0.05, 0.75, x) ** 2)), x - 0.75)
  let paint = over(clear, colour('#ff7a2f'), cover(flame, 0.05))
  paint = over(paint, colour('#ffc861'), cover(flame + 0.14, 0.07))
  return over(paint, colour('#fffbe8'), cover(circle(x - 0.22, y, 0.26), 0.08))
}

/** Every picture the game lists in public/automata.json, by id. */
export const pictures: Record<string, () => Uint8Array> = {
  ground: () => picture(1024, ground),
  tree: () => picture(256, tree(0.3, '#14304a', '#3f8d82')),
  'tree-2': () => picture(256, tree(2.1, '#1a2550', '#5566a8')),
  'tree-3': () => picture(256, tree(4.4, '#12304a', '#4f9a7c')),
  tuft: () => picture(64, tuft),
  flower: () => picture(80, flower),
  stone: () => picture(64, stone),
  lantern: () => picture(224, lantern),
  glow: () => picture(128, glow),
  bead: () => picture(32, bead),
  mote: () => picture(16, mote),
  shade: () => picture(128, shade),
  snipper: () => picture(128, snipper),
  firefly: () => picture(96, firefly),
  ember: () => picture(96, ember),
}
