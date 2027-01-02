import { material } from '@automataframework/3d/scene'
import {
  buildWorld,
  compileSectors,
  sectorsSchema,
  surfaceSpans,
  unwrapLightmaps,
  type LightOptions,
} from '@automataframework/world-builder'
import { writeShell } from '../../world-builder/src/surfaces/write.ts'
import plaster from '../../3d/presets/materials/plaster.json' with { type: 'json' }

export function finish(id: string, colour: string, linearColour: number[]) {
  return material.schema.parse({ ...plaster, id, colour, linearColour, maps: {} })
}
const materials = {
  plaster: finish('plaster', '#dddddd', [0.72, 0.72, 0.72]),
  coral: finish('coral', '#ee372a', [0.86, 0.035, 0.025]),
  jade: finish('jade', '#1cc88e', [0.012, 0.58, 0.27]),
}

export function studio() {
  const surface = { material: 'plaster' }
  const plan = compileSectors(
    sectorsSchema.parse({
      format: 1,
      id: 'studio',
      uid: 'uid://cd890f3purks2',
      kind: 'sectors3D',
      seed: 7,
      start: 'room',
      reach: [],
      sectors: [
        {
          id: 'room',
          region: 'room',
          use: 'interior',
          walkable: true,
          loop2D: [
            [-3, -2],
            [3, -2],
            [3, 3],
            [-3, 3],
          ],
          floor: 0,
          ceiling: 3.5,
          surfaces: { floor: surface, ceiling: surface, walls: surface },
        },
      ],
      openings: [],
    }),
  )
  if (!plan.ok) throw Error(plan.problems[0]!.message)
  return { ...surfaceSpans(plan.value), world: buildWorld(plan.value) }
}

export function room() {
  const { spans, owners, world } = studio()
  for (const span of spans) {
    if (span.normal.x > 0.9) span.material = 'coral'
    if (span.normal.x < -0.9) span.material = 'jade'
  }
  const charts = new Map(
    unwrapLightmaps(spans).atlases.flatMap((atlas) =>
      atlas.charts.map((chart) => [chart.id, chart.lightmapUV] as const),
    ),
  )
  const shell = writeShell(spans, charts, owners)
  return { shell, world, materials }
}
export const production: LightOptions = {
  seed: 7,
  samples: 64,
  spacing: 2,
  lamps: [-2.3, 2.3].map((x) => ({ position3D: { x, y: 2.65, z: -0.5 }, colour: [5, 5, 5], radius: 0.24 })),
  sunKeys: [{ name: 'day', direction: { x: 1, y: 3, z: -1 }, colour: [3, 2.8, 2.4], sky: [0.4, 0.55, 0.8] }],
}
