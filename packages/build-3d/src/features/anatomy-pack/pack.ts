import { normalize3D, cross3D, dot3D } from '@automataframework/core'
import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { CompiledSectors3D } from '../plan-check/check.ts'
import { blueprintSchema3D } from '../blueprint-schema/schema.ts'
import { compileBlueprint3D } from '../blueprint-compile/compile.ts'
import { measureSpan3D } from '../anatomy-snap/span.ts'
import { writeShell } from '../surfaces/write.ts'
import { surfaceSpans3D } from '../surfaces/spans.ts'
import { materials3D } from '../materials/sample.ts'
import { decalSpans3D } from '../plan-decals/decals.ts'
const folder = join(import.meta.dirname, '../../../kits')
export function kitLibrary3D(cwd?: string) {
  const ids = new Set<string>()
  function read(directory: string) {
    return readdirSync(directory)
      .filter((name) => name.endsWith('.json'))
      .toSorted()
      .map((name) => {
        const path = join(directory, name)
        if (!lstatSync(path).isFile()) throw Error('Use a regular kit file.')
        const result = blueprintSchema3D.safeParse(JSON.parse(readFileSync(path, 'utf8')))
        if (!result.success) throw Error('Invalid kit in ' + name + '.')
        const kit = result.data
        if (ids.has(kit.id)) throw Error('Duplicate kit ' + kit.id + '.')
        ids.add(kit.id)
        return kit
      })
  }
  const kits = read(folder)
  if (cwd) {
    let directory = cwd
    for (const name of ['public', 'content', 'kits']) {
      directory = join(directory, name)
      if (!existsSync(directory) || !lstatSync(directory).isDirectory()) return kits
    }
    kits.push(...read(directory))
  }
  return kits
}
export type Groups3D = ReturnType<typeof compileBlueprint3D>
export function packAnatomy3D(plan: CompiledSectors3D, pictures: Record<string, string> = {}, kits = kitLibrary3D()) {
  const { owners } = surfaceSpans3D(plan)
  let owner = Object.keys(owners).length
  const spans: Parameters<typeof writeShell>[0] = decalSpans3D(plan, owners, pictures)
  const bodies = []
  const entries = []
  const instances = []
  for (const { id, on, kit, parameters } of plan.anatomy) {
    const blueprint = kits.find((item) => item.id === kit)
    const {
      origin: anchor,
      cornerOrigin,
      axis,
      region,
      width,
      height,
      slope,
      sill,
      wallThickness,
      kind,
      portal,
      normal: surfaceNormal,
    } = measureSpan3D(plan, on)
    if (
      !blueprint ||
      (blueprint.snaps && !blueprint.snaps.some((value) => value === kind)) ||
      (kind === 'opening' && blueprint.snaps?.includes('edge') && portal?.kind !== 'step')
    )
      throw Error(id + ' cannot snap to ' + on + '.')
    const inputs: Record<string, number> = Object.create(null)
    for (const [key, value] of Object.entries(parameters ?? {})) {
      if (typeof value !== 'number') throw Error(id + ' needs a numeric ' + key + '.')
      inputs[key] = value
    }
    const groups = compileBlueprint3D(
      blueprint,
      width,
      inputs,
      kits.filter((other) => other !== blueprint),
      {
        height,
        sill,
        wallThickness,
        slope,
        normalX: surfaceNormal.x,
        normalY: surfaceNormal.y,
        normalZ: surfaceNormal.z,
      },
    )
    const origin = cornerOrigin?.(groups) ?? anchor
    entries.push({ id, groups })
    instances.push({ id, kit, origin, axis, width, height, parameters })
    if (owner >= 65535) throw Error('Too many anatomy owners.')
    owners['anatomy:' + id] = ++owner
    for (const { material, positions, normals, uv, parts } of groups) {
      if (!Object.hasOwn(materials3D, material)) throw Error(id + ' has an unknown material.')
      function rotate(values: number[], index: number) {
        const x = values[index]!,
          z = values[index + 2]!
        return { x: axis.x * x - axis.z * z, y: values[index + 1]!, z: axis.z * x + axis.x * z }
      }
      for (let index = 0; index < positions.length; index += 3) {
        const p = rotate(positions, index),
          n = rotate(normals, index)
        positions.splice(index, 3, p.x + origin.x, p.y + origin.y + positions[index]! * slope, p.z + origin.z)
        if (slope) {
          const normal = normalize3D({ x: n.x - axis.x * slope * n.y, y: n.y, z: n.z - axis.z * slope * n.y })
          const reference = Math.abs(normal.y) < 0.95 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 }
          const u = normalize3D(cross3D(reference, normal))
          const point = { x: positions[index]!, y: positions[index + 1]!, z: positions[index + 2]! }
          uv.splice((index / 3) * 2, 2, dot3D(point, u), dot3D(point, cross3D(normal, u)))
          Object.assign(n, normal)
        }
        normals.splice(index, 3, n.x, n.y, n.z)
      }
      for (const { first, count, tag } of parts) {
        const points = Array.from({ length: count }, (_, i) => {
          const j = (first + i) * 3
          return { x: positions[j]!, y: positions[j + 1]!, z: positions[j + 2]! }
        })
        spans.push({
          owner,
          id,
          region,
          material,
          condition: 'weathered',
          points,
          tag,
          normal: axis,
          normals: normals.slice(first * 3, (first + count) * 3),
          uv: uv.slice(first * 2, (first + count) * 2),
        })
        if (tag === 'structural') {
          const points3D = [...new Map(points.map((point) => [JSON.stringify(point), point])).values()]
          if (points3D.length > 64) throw Error(id + ' needs a hull with at most 64 points.')
          bodies.push({
            id: 'anatomy-' + id + '-' + bodies.length,
            fadeable: false,
            shapes: [
              {
                shape: 'hull' as const,
                layer: 'world' as const,
                points3D,
              },
            ],
          })
        }
      }
    }
  }
  return { entries, bodies, anatomy: writeShell(spans, undefined, owners, instances) }
}
