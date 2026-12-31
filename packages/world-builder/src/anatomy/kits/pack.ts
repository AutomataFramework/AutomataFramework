import { normalize3D, cross, dot, subtract3D, type Vector3D } from '@automataframework/core'
import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { CompiledSectors } from '../../plan-compile/compile.ts'
import { blueprintSchema, type Blueprint } from '../../kits/schema.ts'
import { trimMitres } from '../../kits/trim.ts'
import { compileKit } from '../../kits/compile.ts'
import { measureSpan } from '../span.ts'
import { writeShell } from '../../surfaces/write.ts'
import { surfaceSpans } from '../../surfaces/spans.ts'
import { materials } from '../../picture-materials/sample.ts'
import { decalSpans } from '../../plan-compile/decals.ts'
const folder = join(import.meta.dirname, '../../../kits')
/**
 * Loads the available kit blueprints for a project.
 * @param cwd - Game project directory.
 */
export function kitLibrary(cwd?: string) {
  const ids = new Set<string>()
  function read(directory: string) {
    return readdirSync(directory)
      .filter((name) => name.endsWith('.json'))
      .toSorted()
      .map((name) => {
        const path = join(directory, name)
        if (!lstatSync(path).isFile()) throw Error('Use a regular kit file.')
        const result = blueprintSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')))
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
export type Groups3D = ReturnType<typeof compileKit>
/**
 * Packs detailed geometry for a compiled sector plan.
 * @param plan - Compiled sector layout.
 * @param pictures - Picture references.
 * @param kits - Available kit blueprints.
 */
export function packAnatomy(
  plan: CompiledSectors,
  pictures: Record<string, string> = {},
  kits: Blueprint[] = kitLibrary(),
) {
  const { owners, spans: shell } = surfaceSpans(plan)
  let owner = Object.keys(owners).length
  const spans: Parameters<typeof writeShell>[0] = decalSpans(plan, owners, pictures)
  const mitres = trimMitres(plan)
  const bodies = []
  const entries = []
  const instances: object[] = []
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
    } = measureSpan(plan, on)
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
    const groups = compileKit(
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
      mitres.get(id),
    )
    const origin = cornerOrigin?.(groups) ?? anchor
    entries.push({ id, groups, moving: kit === 'door-leaf' || kit === 'shutters' })
    instances.push({ id, kit, origin, axis, width, height, parameters })
    if (owner >= 65535) throw Error('Too many anatomy owners.')
    owners['anatomy:' + id] = ++owner
    for (const { material, positions, normals, uv, parts } of groups) {
      if (!Object.hasOwn(materials, material)) throw Error(id + ' has an unknown material.')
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
          const u = normalize3D(cross(reference, normal))
          const point = { x: positions[index]!, y: positions[index + 1]!, z: positions[index + 2]! }
          uv.splice((index / 3) * 2, 2, dot(point, u), dot(point, cross(normal, u)))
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
  return {
    entries,
    bodies,
    shell,
    get anatomy() {
      return writeShell(recess(spans, shell, mitres), undefined, owners, instances)
    },
  }
}

type Spans = Parameters<typeof writeShell>[0]
const vectorKey = (p: Vector3D) => [p.x, p.y, p.z].map((n) => Math.round(n * 1e7)).join(',')
// Keep the solid and hull intact. Only the rendered triangles can be recessed.
function recess(spans: Spans, shell: Spans, mitres: ReturnType<typeof trimMitres>) {
  const offsets = new Map<string, Map<string, Vector3D>>()
  const recessed = spans.map((span) => {
    if (!span.normals) return span
    const points = span.points.slice()
    for (let i = 0; i < points.length; i += 3) {
      const triangle = points.slice(i, i + 3)
      const parent = shell.find(({ points: surface, normal }) => {
        if (!triangle.every((p) => Math.abs(dot(subtract3D(p, surface[0]!), normal)) < 1e-7)) return false
        for (let j = 0; j < surface.length; j += 3) if (overlap(triangle, surface.slice(j, j + 3), normal)) return true
        return false
      })
      if (parent)
        for (const [index, p] of triangle.entries()) {
          if (mitres.has(span.id)) {
            const vertex = vectorKey(p)
            const normals = offsets.get(vertex) ?? new Map<string, Vector3D>()
            normals.set(vectorKey(parent.normal), parent.normal)
            offsets.set(vertex, normals)
            continue
          }
          const { x, y, z } = parent.normal
          points[i + index] = { x: p.x - 0.004 * x, y: p.y - 0.004 * y, z: p.z - 0.004 * z }
        }
    }
    return { ...span, points }
  })
  // Both mitred ends and every triangle sharing the seam must move together.
  for (const span of recessed) {
    if (!mitres.has(span.id)) continue
    for (const [index, point] of span.points.entries()) {
      const moved = { ...point }
      for (const normal of offsets.get(vectorKey(point))?.values() ?? []) {
        moved.x -= 0.004 * normal.x
        moved.y -= 0.004 * normal.y
        moved.z -= 0.004 * normal.z
      }
      span.points[index] = moved
    }
  }
  return recessed
}
function overlap(a: Vector3D[], b: Vector3D[], normal: Vector3D) {
  return [a, b].every((face) =>
    face.every((p, i) => {
      const axis = cross(normal, subtract3D(face[(i + 1) % 3]!, p))
      const project = (q: Vector3D) => dot(q, axis)
      const left = a.map(project),
        right = b.map(project)
      return Math.max(...left) > Math.min(...right) + 1e-10 && Math.max(...right) > Math.min(...left) + 1e-10
    }),
  )
}
