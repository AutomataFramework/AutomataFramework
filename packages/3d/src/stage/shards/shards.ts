import { cross, normalize3D, subtract3D, type Renderer, type Quaternion, type Vector3D } from '@automataframework/core'
import { decodeShards, type Shard } from '../../built-scene/shards.ts'
import type { BuiltScene } from '../../built-scene/types.ts'
import { queue } from '../../draw/commands.ts'
import type { ResolvedScene } from '../../scene/resolve.ts'

type Pose = { position3D: Vector3D; rotation3D: Quaternion }
function prepareShard({ centre, volume, faces, vertices }: Shard) {
  const groups = new Map<string, number[]>()
  const points = vertices.map((vertex) => subtract3D(vertex, centre))
  for (const {
    material,
    indices: [first, second, third],
  } of faces) {
    const data = groups.get(material) ?? []
    const a = points[first]!,
      b = points[second]!,
      c = points[third]!
    const normal = normalize3D(cross(subtract3D(b, a), subtract3D(c, a)))
    for (const { x, y, z } of [a, b, c]) data.push(x, y, z, normal.x, normal.y, normal.z, x, y, 1, 1, 1)
    groups.set(material, data)
  }
  const meshes = Array.from(groups, ([material, data]) => ({ material, parts: [{ vertices: new Float32Array(data) }] }))
  return {
    centre,
    radius: Math.cbrt(volume) * 0.4,
    draw(renderer: Renderer, pose: Pose, owner: number) {
      for (const { material, parts } of meshes) queue(renderer, { parts }, { ...pose, owner, material })
    },
  }
}

export async function loadShards(
  renderer: Renderer,
  built: BuiltScene | null,
  { scene, sceneId }: { scene?: ResolvedScene; sceneId?: string },
) {
  const pieces = new Map(built?.shards)
  const plans = renderer.manifest?.content.filter(({ kind }) => kind === 'sectors3D') ?? []
  const plan = plans.length === 1 ? plans[0] : plans.find(({ id }) => id === sceneId)
  if (plan && renderer.read) {
    const read = renderer.read
    await Promise.all(
      (scene?.objects ?? []).map(async ({ id, components }) => {
        if (!components?.fracture3D || pieces.has(id)) return
        const file = await read('built/' + plan.id + '/shards.' + id.replaceAll('/', '.') + '.bin')
        pieces.set(id, decodeShards(new Uint8Array(await file.arrayBuffer())))
      }),
    )
  }
  return new Map(Array.from(pieces, ([id, shards]) => [id, shards.map(prepareShard)]))
}
