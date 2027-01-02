import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sourceHook } from './source-3d.ts'

const hook = await sourceHook()
const { bakeLight, buildSurfaces, buildWorld, compileSectors, sectorsSchema } =
  await import('../packages/world-builder/src/index.ts')
const { preparePlacements } = await import('../packages/world-builder/src/asset-place/place.ts')
const { coarseBakeProfile } = await import('../packages/world-builder/src/environment/build.ts')
const { prepareModel } = await import('../packages/world-builder/src/asset-shape/read.ts')
const { pack } = await import('../packages/3d/src/bake-write/write.ts')
hook?.deregister()

function urn() {
  const rings = [
    [0.24, 0],
    [0.32, 0.12],
    [0.24, 0.2],
    [0.23, 0.38],
    [0.42, 0.65],
    [0.46, 0.84],
    [0.42, 1.02],
    [0.24, 1.2],
    [0.24, 1.3],
    [0.31, 1.35],
    [0.3, 1.4],
    [0.19, 1.4],
    [0.18, 1.17],
    [0, 1.1],
  ] as const
  const positions = [],
    indices = []
  const sides = 64
  for (const [row, [radius, y]] of rings.entries()) {
    for (let side = 0; side < sides; side++) {
      const angle = (side * 2 * Math.PI) / sides
      positions.push(radius * Math.cos(angle), y, radius * Math.sin(angle))
      if (!row) continue
      const left = (row - 1) * sides + side
      const right = (row - 1) * sides + ((side + 1) % sides)
      indices.push(left, left + sides, right, right, left + sides, right + sides)
    }
  }
  const points = Buffer.from(new Float32Array(positions).buffer)
  const faces = Buffer.from(new Uint32Array(indices).buffer)
  const bytes = Buffer.concat([points, faces])
  const model = pack(
    {
      asset: { version: '2.0' },
      buffers: [{ byteLength: bytes.length }],
      bufferViews: [
        { buffer: 0, byteLength: points.length },
        { buffer: 0, byteOffset: points.length, byteLength: faces.length },
      ],
      accessors: [
        { bufferView: 0, type: 'VEC3', componentType: 5126, count: positions.length / 3 },
        { bufferView: 1, type: 'SCALAR', componentType: 5125, count: indices.length },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    },
    bytes,
  )
  return prepareModel(model, { class: 'prop', detailLevels: 3 })
}

const examples = join(import.meta.dirname, '../packages/examples-3d')
const inlay = join(examples, 'coplanar')

export function prepareGeometry(output: string) {
  const plan = sectorsSchema.parse(JSON.parse(readFileSync(join(output, 'garden.json'), 'utf8')))
  const result = compileSectors(plan)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const { geometry, assets, staticPieces } = preparePlacements(inlay, plan)
  const { shell } = buildSurfaces(result.value, [], staticPieces)
  const light = bakeLight({ world: buildWorld(result.value), shell, assets: geometry }, coarseBakeProfile)
  writeFileSync(join(output, 'shell.glb'), shell)
  writeFileSync(join(output, 'light.bin'), light)
  writeFileSync(join(output, 'urn.glb'), urn())
  copyFileSync(join(inlay, 'public/models/brass/model.glb'), join(output, 'brass.glb'))
  writeFileSync(join(output, 'inlay.json'), JSON.stringify(assets[0]!.position3D) + '\n')
}
