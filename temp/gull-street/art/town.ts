// Writes the town as triangles with baked sky shade, one group for each surface.
import { lightOcclusion } from '@automataframework/world-builder'
import { toSun } from '../src/sun.ts'
import { buildTown } from './town/plan.ts'
import { lampSpots } from './town/furniture.ts'
import { sheet } from './town/sheet.ts'

const rayCount = 48
/** Even directions all round. */
const rays = Array.from({ length: rayCount * 2 }, (_, index) => {
  const up = 1 - (index + 0.5) / rayCount
  const flat = Math.sqrt(1 - up * up),
    turn = index * 2.399963
  return { x: Math.cos(turn) * flat, y: up, z: Math.sin(turn) * flat }
})

export function makeTown() {
  buildTown()
  const blockers = Float32Array.from(sheet.blockers)
  const cast = lightOcclusion({
    meshes: [
      {
        positions: blockers,
        normals: blockers,
        tangents: blockers,
        uv: blockers,
        lightmapUV: blockers,
        sky: new Uint8Array(),
        bentNormals: new Int8Array(),
        owner: 1,
      },
    ],
  })
  const seen = new Map<string, readonly [number, number, number, number]>()
  function shade(position: readonly number[], normal: readonly number[]) {
    const key = [...position, ...normal].map((value) => Math.round(value * 50)).join()
    const known = seen.get(key)
    if (known) return known
    const [x, y, z] = position as [number, number, number]
    const [nx, ny, nz] = normal as [number, number, number]
    const origin = { x: x + nx * 0.03, y: y + ny * 0.03, z: z + nz * 0.03 }
    const sum = { x: 0, y: 0, z: 0 }
    let open = 0,
      above = 0,
      total = 0,
      glow = 0
    for (const ray of rays) {
      const facing = ray.x * nx + ray.y * ny + ray.z * nz
      if (facing <= 0.02) continue
      total += facing
      const hit = cast(origin, ray, 16)
      if (ray.y > 0) above += facing
      if (hit) {
        // One bounce: sunlit things nearby throw warm light back.
        const lit = hit.normal.x * toSun.x + hit.normal.y * toSun.y + hit.normal.z * toSun.z
        if (lit <= 0.02) continue
        const from = {
          x: hit.position3D.x + hit.normal.x * 0.03,
          y: hit.position3D.y + hit.normal.y * 0.03,
          z: hit.position3D.z + hit.normal.z * 0.03,
        }
        if (!cast.shadow(from, toSun, 80)) glow += facing * lit
        continue
      }
      if (ray.y <= 0) continue
      open += facing
      sum.x += ray.x
      sum.y += ray.y
      sum.z += ray.z
    }
    const length = Math.hypot(sum.x, sum.y, sum.z)
    const result = [
      Math.round((above ? open / above : 1) * Math.min(1, 0.35 + (total ? above / total : 1)) * 255),
      Math.round(length ? (sum.x / length) * 127 : nx * 60),
      Math.round(length ? (sum.y / length) * 127 : 60),
      Math.round((total ? Math.min(1, (glow / total) * 1.6) : 0) * 127),
    ] as const
    seen.set(key, result)
    return result
  }
  const groups: { finish: string; count: number }[] = []
  const chunks: Uint8Array[] = []
  let triangles = 0
  for (const [finish, part] of [...sheet.parts].toSorted(([a], [b]) => a.localeCompare(b))) {
    const count = part.positions.length / 3
    triangles += count / 3
    const numbers = new Float32Array(count * 5)
    const small = new Int8Array(count * 10)
    for (let index = 0; index < count; index += 1) {
      const position = part.positions.slice(index * 3, index * 3 + 3),
        normal = part.normals.slice(index * 3, index * 3 + 3)
      numbers.set([...position, part.uv[index * 2]!, part.uv[index * 2 + 1]!], index * 5)
      const [sky, bentX, bentY, glow] = shade(position, normal)
      const tangent = part.tangents.slice(index * 3, index * 3 + 3)
      small.set(
        [
          ...normal.map((value) => Math.round(value * 127)),
          ...tangent.map((value) => Math.round(value * 127)),
          sky - 128,
          bentX,
          bentY,
          glow,
        ],
        index * 10,
      )
    }
    groups.push({ finish, count })
    chunks.push(
      new Uint8Array(numbers.buffer),
      new Uint8Array(small.buffer),
      new Uint8Array((4 - ((count * 10) % 4)) % 4),
    )
  }
  const head = new TextEncoder().encode(JSON.stringify({ groups, solids: sheet.solids, lamps: lampSpots }))
  const padded = new Uint8Array(4 + Math.ceil(head.length / 4) * 4).fill(32)
  new DataView(padded.buffer).setUint32(0, padded.length - 4, true)
  padded.set(head, 4)
  return { bytes: Buffer.concat([padded, ...chunks]), triangles, solids: sheet.solids, lamps: lampSpots }
}
