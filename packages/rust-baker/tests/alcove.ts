import { unwrapLightmaps, type LightOptions } from '@automataframework/world-builder'
import { writeShell } from '../../world-builder/src/surfaces/write.ts'
import { finish, studio } from './room.ts'

const daylight: LightOptions = {
  seed: 7,
  lamps: [],
  sunKeys: [{ name: 'day', direction: { x: -1, y: 1.48, z: 0.74 }, colour: [30, 19, 9], sky: [0.38, 2.15, 5.9] }],
}

export const beforeSettings = { ...daylight, samples: 64, spacing: 2 }
export const afterSettings = { ...daylight, samples: 256, spacing: 0.75 }
export const materialBounce = { bounces: 4, albedoBounce: true }

const crown = (u: number) => 1.45 + Math.sqrt(Math.max(0, 1.8 * 1.8 - (u - 0.62) * (u - 0.62)))

function vault(i: number) {
  const t = (i - 12) / 12
  const x = (2 * t) / (1 + t * t)
  return [0.55 + 1.93 * x, 1.42 + (1.6 * (1 - t * t)) / (1 + t * t)] as const
}

const outer = (x: number, y: number) => [0.55 + (x - 0.55) * 1.065, 1.42 + (y - 1.42) * 1.075] as const

export function alcove() {
  const { spans, owners, world } = studio()
  const materials = {
    plaster: finish('plaster', '#eee4db', [0.84, 0.79, 0.72]),
    clay: finish('clay', '#c83722', [0.57, 0.08, 0.03]),
    tile: { ...finish('tile', '#d45530', [0.78, 0.135, 0.035]), maps: { colour: 'paving' } },
    pane: { ...finish('pane', '#fff9f0', [1, 0.97, 0.9]), opacity: 0.04 },
    stone: finish('stone', '#e3af68', [0.76, 0.42, 0.19]),
    shade: finish('shade', '#9db1c4', [0.34, 0.41, 0.52]),
    slate: finish('slate', '#20385c', [0.02, 0.06, 0.12]),
  }
  const pieces = spans.filter(({ normal }) => normal.y || normal.z < 0)
  for (const piece of pieces) if (piece.normal.y > 0) piece.material = 'tile'
  function panel(
    owner: number,
    material: keyof typeof materials,
    plane: number,
    start: number,
    end: number,
    bottom: number,
    top: number,
    rise = top,
    sill = bottom,
    group?: string,
  ) {
    const side = owner === 6 ? 1 : owner === 4 ? -1 : 0
    const corners = [
      [start, bottom],
      [end, sill],
      [end, rise],
      [start, top],
    ] as const
    const order = side === 1 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]
    const points = order.map((index) => {
      const [u, y] = corners[index]!
      return { x: side ? plane : u, y, z: side ? u : plane }
    })
    const uv = order.flatMap((index) => corners[index]!)
    const existing = group && pieces.find((entry) => entry.id === group)
    if (existing) {
      existing.points.push(...points)
      existing.uv.push(...uv)
      return
    }
    pieces.push({
      id: group ?? 'span-' + pieces.length,
      region: 'room',
      owner,
      condition: 'pristine',
      material,
      points,
      normal: { x: side, y: 0, z: side ? 0 : 1 },
      uv,
    })
  }
  // A glazed west arch casts its silhouette across the tiles. The opposite opening faces the sky.
  panel(6, 'clay', -3, -2, -1.18, 0, 3.5)
  panel(6, 'clay', -3, 2.42, 3, 0, 3.5)
  panel(6, 'pane', -3, -1.18, 2.42, 0, 3.5)
  for (let i = 0; i < 12; i++) {
    const a = -1.18 + (3.6 * i) / 12,
      b = -1.18 + (3.6 * (i + 1)) / 12
    panel(6, 'clay', -2.99, a, b, crown(a), 3.5, 3.5, crown(b), 'west')
  }
  panel(6, 'slate', -2.96, 0.46, 0.64, 0, 3.28)
  panel(6, 'slate', -2.96, -1.18, 2.42, 1.38, 1.54)
  panel(4, 'plaster', 3, -2, -1.35, 0, 3.5)
  panel(4, 'plaster', 3, 1.85, 3, 0, 3.5)
  panel(4, 'plaster', 3, -1.35, 1.85, 0, 0.48)
  panel(4, 'plaster', 3, -1.35, 1.85, 3.1, 3.5)
  panel(4, 'slate', 2.98, -1.35, 1.85, 0.45, 0.52)
  panel(4, 'slate', 2.98, -0.34, -0.23, 0.48, 3.1)
  panel(4, 'slate', 2.98, -1.35, 1.85, 2.27, 2.37)
  panel(3, 'clay', -2, -3, -1.45, 0, 3.5)
  panel(3, 'shade', -2, -1.45, 3, 0, 3.5)
  panel(3, 'slate', -1.98, -1.45, 3, 0, 0.13)
  panel(3, 'clay', -1.27, -3, -1.38, 0, 3.5)
  panel(3, 'plaster', -1.27, 2.48, 3, 0, 3.5)
  for (const [owner, x, edge] of [
    [6, -1.38, -1],
    [4, 2.48, 1],
  ] as const) {
    panel(owner, 'shade', x, -2, -1.27, 0, 1.42)
    panel(3, 'stone', -1.22, x - 0.22, x + 0.22, 1.35, 1.46)
    panel(3, 'slate', -1.21, x - 0.2, x + 0.2, 1.32, 1.36)
    for (const [offset, width, height, material] of [
      [0, 0.12, 1.42, 'stone'],
      [0.12, 0.06, 1.42, 'slate'],
      [0, 0.26, 0.24, 'slate'],
    ] as const) {
      const a = x + offset * edge,
        b = a + width * edge
      panel(3, material, height < 1 ? -1.2 : -1.24 + offset / 10, Math.min(a, b), Math.max(a, b), 0, height)
    }
  }
  const rim: (typeof pieces)[number] = {
    id: 'rim',
    owner: 3,
    region: 'room',
    material: 'stone',
    condition: 'pristine',
    normal: { x: 0, y: 0, z: 1 },
    points: [],
    uv: [],
  }
  pieces.push(rim)
  for (let i = 0; i < 24; i++) {
    const [a, low] = vault(i),
      [b, high] = vault(i + 1)
    panel(3, 'plaster', -1.27, a, b, low, 3.5, 3.5, high, 'arch')
    const arc = [[a, low], [b, high], outer(b, high), outer(a, low)] as const
    const band = [0, 1, 2, 0, 2, 3].map((index) => arc[index]!)
    rim.points.push(...band.map(([x, y]) => ({ x, y, z: -1.24 })))
    rim.uv.push(...band.flat())
    const length = Math.hypot(b - a, high - low)
    const coords = [
      [a, low, -2],
      [b, high, -2],
      [b, high, -1.27],
      [a, low, -1.27],
    ] as const
    const order = [0, 1, 2, 0, 2, 3]
    pieces.push({
      id: 'vault-' + i,
      region: 'room',
      owner: 3,
      material: 'shade',
      condition: 'pristine',
      normal: { x: (high - low) / length, y: (a - b) / length, z: 0 },
      points: order.map((index) => {
        const [x, y, z] = coords[index]!
        return { x, y, z }
      }),
      uv: order.flatMap((index) => [index === 1 || index === 2 ? length : 0, index >= 2 ? 0.73 : 0]),
    })
  }
  for (const piece of pieces) {
    if (piece.normal.y !== 1 && piece !== rim) piece.region = 'walls'
    // Keep hidden faces as bounce surfaces without allocating a display-sized chart.
    if (piece.normal.z < 0 || piece.normal.y === -1) piece.uv = piece.uv.map((value) => value / 4)
  }
  const charts = new Map(
    unwrapLightmaps(pieces, ['walls']).atlases.flatMap((atlas) =>
      atlas.charts.map((chart) => [chart.id, chart.lightmapUV] as const),
    ),
  )
  const shell = writeShell(pieces, charts, owners)
  return { shell, world: { ...world, bake: { ...world.bake, tintedShadows: true } }, materials }
}
