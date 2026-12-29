import { triangle3D, tooClose } from './clearance.ts'
import { z } from 'zod'
import {
  cross,
  dot,
  subtract3D,
  length3D,
  length2D,
  normalize3D,
  type Vector3D,
  type Result,
} from '@automataframework/core'
import type { Blueprint } from '../kits/schema.ts'
import { kitLibrary, packAnatomy, type Groups3D } from './kits/pack.ts'
import type { CompiledSectors } from '../plan-compile/compile.ts'
const epsilon = 1e-7
type Face = { points: Vector3D[]; normal: Vector3D; edges: Vector3D[]; id: string; part: number }
function separated(a: Face, b: Face, axis: Vector3D, tolerance: number) {
  if (length3D(axis) < epsilon) return false
  const direction = normalize3D(axis)
  const project = (point: Vector3D) => dot(point, direction)
  const left = a.points.map(project),
    right = b.points.map(project)
  return Math.max(...left) <= Math.min(...right) + tolerance || Math.max(...right) <= Math.min(...left) + tolerance
}
function conflict(a: Face, b: Face) {
  if (length3D(cross(a.normal, b.normal)) < epsilon) {
    if (dot(a.normal, b.normal) < 0 || Math.abs(dot(a.normal, subtract3D(a.points[0]!, b.points[0]!))) > epsilon) return
    if (![...a.edges, ...b.edges].some((edge) => separated(a, b, cross(edge, a.normal), epsilon)))
      return 'coplanar faces'
  } else if (
    a.part !== b.part &&
    !separated(a, b, a.normal, epsilon) &&
    !separated(a, b, b.normal, epsilon) &&
    !a.edges.some((left) => b.edges.some((right) => separated(a, b, cross(left, right), epsilon)))
  )
    return 'overlapping parts'
}
// A closed part can sit entirely inside another without crossing a triangle.
function contains(faces: Face[], point: Vector3D) {
  const direction = { x: 1, y: 0.317, z: 0.613 }
  let winding = 0
  for (const { points, edges, normal } of faces) {
    const divisor = dot(direction, normal)
    if (Math.abs(divisor) < epsilon) continue
    const delta = subtract3D(point, points[0]!)
    const distance = -dot(delta, normal) / divisor
    if (distance < -epsilon) continue
    const hit = {
      x: point.x + direction.x * distance,
      y: point.y + direction.y * distance,
      z: point.z + direction.z * distance,
    }
    if (edges.some((edge, i) => dot(cross(edge, subtract3D(hit, points[i]!)), normal) < -epsilon)) continue
    if (distance <= epsilon) return false
    winding += Math.sign(divisor)
  }
  return winding !== 0
}
/**
 * Audits grouped geometry against the surrounding shell.
 * @param entries - Geometry groups and movement flags.
 * @param shell - Shell points by ID.
 */
export function auditAnatomy(
  entries: { id: string; groups: Groups3D; moving?: boolean }[],
  shell: { id: string; points: Vector3D[] }[] = [],
) {
  const findings = new Set<string>()
  const faces: Face[] = []
  let part = 0
  for (const { id, groups } of entries)
    for (const { positions, uv, parts } of groups)
      for (const { first, count } of parts) {
        part++
        const uses = new Map<string, number>()
        for (let start = first; start < first + count; start += 3) {
          const points = [start, start + 1, start + 2].map((i) => ({
            x: positions[i * 3]!,
            y: positions[i * 3 + 1]!,
            z: positions[i * 3 + 2]!,
          }))
          const edges = points.map((p, i) => {
            const j = (i + 1) % 3,
              q = points[j]!,
              edge = subtract3D(q, p)
            const key = [p, q]
              .map((point) =>
                Object.values(point)
                  .map((n) => Math.round(n / epsilon))
                  .join(','),
              )
              .toSorted()
              .join('/')
            uses.set(key, (uses.get(key) ?? 0) + 1)
            const a = (start + i) * 2,
              b = (start + j) * 2
            const ratio = length2D({ x: uv[a]! - uv[b]!, y: uv[a + 1]! - uv[b + 1]! }) / length3D(edge)
            if (!Number.isFinite(ratio) || Math.abs(ratio - 1) > 0.001) findings.add(id + ' has UVs off texel density.')
            return edge
          })
          const face = { id, part, points, edges, normal: normalize3D(cross(edges[0]!, edges[1]!)) }
          faces.push(face)
        }
        if ([...uses.values()].some((n) => n !== 2)) findings.add(id + ' has an open edge.')
      }
  const moving = new Set(entries.filter((item) => item.moving).map((item) => item.id))
  if (moving.size) {
    const walls = shell.flatMap(({ id, points }) =>
      Array.from({ length: points.length / 3 }, (_, i) => ({ id, ...triangle3D(points.slice(i * 3, i * 3 + 3)) })),
    )
    const obstacles = [...walls, ...faces]
    for (const face of faces) {
      if (!moving.has(face.id)) continue
      for (const other of obstacles)
        if (face.id !== other.id && tooClose(face, other))
          findings.add(face.id + ' needs 15 mm clearance beside ' + other.id + '.')
    }
  }
  const solids = [...Map.groupBy(faces, (face) => face.part).values()]
  for (const solid of solids) {
    const first = solid[0]!
    const point = first.points[0]!
    for (const other of solids) {
      if (other === solid) continue
      if (
        ['x', 'y', 'z'].some((key) => {
          const axis = key as keyof Vector3D
          return (
            !other.some((face) => face.points.some((p) => p[axis] < point[axis] - epsilon)) ||
            !other.some((face) => face.points.some((p) => p[axis] > point[axis] + epsilon))
          )
        })
      )
        continue
      if (contains(other, point)) findings.add(first.id + ' overlaps ' + other[0]!.id + '.')
    }
  }
  const low = (face: Face) => Math.min(...face.points.map((p) => p.x))
  faces.sort((a, b) => low(a) - low(b))
  for (const [index, a] of faces.entries()) {
    const high = Math.max(...a.points.map((p) => p.x))
    for (let i = index + 1; i < faces.length && low(faces[i]!) <= high + epsilon; i++) {
      const b = faces[i]!,
        issue = conflict(a, b)
      if (issue) findings.add((a.id === b.id ? a.id + ' has ' : a.id + ' and ' + b.id + ' have ') + issue + '.')
    }
  }
  return [...findings]
}
export function checkedAnatomy3D(
  plan: CompiledSectors,
  file: string,
  pictures?: Record<string, string>,
  kits?: Blueprint[] | (() => Blueprint[]),
): Result<ReturnType<typeof packAnatomy>> {
  try {
    const value = packAnatomy(plan, pictures, typeof kits === 'function' ? kits() : kits)
    const issues = auditAnatomy(value.entries, value.shell)
    if (!issues.length) return { ok: true, value }
    return {
      ok: false,
      problems: issues.map((message) => ({ file, line: 1, message, fix: 'Adjust the kit or its placement.' })),
    }
  } catch (error) {
    return {
      ok: false,
      problems: [
        {
          file,
          line: 1,
          message: error instanceof Error ? error.message : 'Invalid anatomy.',
          fix: 'Check the kit and its span.',
        },
      ],
    }
  }
}
async function listAnatomy3D(_: unknown, io: { cwd: string; say(line: string): void }): Promise<Result<string[]>> {
  try {
    const value = kitLibrary(io.cwd).map(
      (kit) => kit.id + ' on ' + (kit.snaps?.join(' or ') ?? 'any span') + ' ' + JSON.stringify(kit.parameters),
    )
    io.say(value.join('\n'))
    return { ok: true, value }
  } catch {
    return {
      ok: false,
      problems: [
        {
          file: 'content/kits',
          line: 1,
          message: 'Cannot read the kit library.',
          fix: 'Check each blueprint and give it a unique id.',
        },
      ],
    }
  }
}

export const anatomyList = {
  name: 'anatomy list',
  tool: 'anatomy_list',
  summary: 'List kits, spans and parameter limits.',
  input: z.object({}),
  run: listAnatomy3D,
}

type PlanInput = {
  kits?: Blueprint[]
  entry: { id: string; path: string }
  plan: CompiledSectors
  pictures?: Record<string, string>
}
type Visit = (cwd: string, id: string | undefined, run: (source: PlanInput) => Result<string[]>) => Result<string[]>
export function anatomyAudit(visit: Visit) {
  return {
    name: 'anatomy audit',
    tool: 'anatomy_audit',
    summary: 'Check trim geometry and UVs.',
    input: z.object({ id: z.string().optional() }),
    async run({ id }: { id?: string | undefined }, io: { cwd: string; say(line: string): void }) {
      const result = visit(io.cwd, id, ({ entry, plan, pictures, kits }) => {
        const checked = checkedAnatomy3D(plan, entry.path, pictures, kits)
        return checked.ok ? { ok: true, value: [entry.id] } : checked
      })
      if (result.ok) io.say('Audited ' + result.value.join(', ') + '.')
      return result
    },
  }
}
