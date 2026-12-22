import { clamp, cross3D, dot3D, normalize3D, subtract3D } from '@automataframework/core'
import type { Mesh3D, Model3D } from '../gltf-meshes/model.ts'
import type { Skin3D } from '../gltf-skins/read.ts'

type Point = { x: number; y: number; z: number }
type Face = { origin: Point; first: Point; second: Point; region: number; normal: Point }
const lower = (a: number, b: number, c = a) => (a < b ? (a < c ? a : c) : b < c ? b : c)
const upper = (a: number, b: number, c = a) => (a > b ? (a > c ? a : c) : b > c ? b : c)
const vertexPoint = (values: number[], index: number) => ({
  x: values[index * 3]!,
  y: values[index * 3 + 1]!,
  z: values[index * 3 + 2]!,
})
const key = (x: number, y: number, z: number) => (x * 4096 + y) * 4096 + z
function hit(face: Face, origin: Point, direction: Point, range: number) {
  const across = cross3D(direction, face.second)
  const determinant = dot3D(face.first, across)
  if (determinant > -1e-12 && determinant < 1e-12) return false
  const offset = subtract3D(origin, face.origin)
  const u = dot3D(offset, across) / determinant
  if (u < 0 || u > 1) return false
  const other = cross3D(offset, face.first)
  const v = dot3D(direction, other) / determinant
  if (v < 0 || u + v > 1) return false
  const distance = dot3D(face.second, other) / determinant
  return distance >= -0.004 && distance <= range - 0.004
}
type Coverage = 'cuff' | 'contact' | 'enclosure' | 'both'
export function garmentIndex(model: Model3D, bound = true) {
  let outer = 16,
    width = 0.03
  for (const mesh of model.meshes)
    for (const value of mesh.positions) width = upper(width, (value < 0 ? -value : value) / 32)
  const cell = (value: number) => Math.floor(value / width)
  const extras = model.source.extras as { automataLayerMask?: unknown } | undefined
  const layers = typeof extras?.automataLayerMask === 'number' ? extras.automataLayerMask : -1
  const grid = new Map<number, Face[]>()
  for (const mesh of model.meshes) {
    const { indices, positions, regions } = mesh
    const slot = outfitSlot(mesh)
    for (let i = 0; i < indices.length; i += 3) {
      const region = regions?.[indices[i]!] ?? 0
      if (region === 5 || (region >= 16 && !((layers >>> (region - 16)) & 1))) continue
      const origin = vertexPoint(positions, indices[i]!),
        b = vertexPoint(positions, indices[i + 1]!),
        c = vertexPoint(positions, indices[i + 2]!)
      const first = subtract3D(b, origin),
        second = subtract3D(c, origin)
      const face = { origin, first, second, region, normal: normalize3D(cross3D(first, second)) }
      if (region >= 16 && region > outer && slot !== 'strap' && slot !== 'waist') outer = region
      for (let x = cell(lower(origin.x, b.x, c.x)); x <= cell(upper(origin.x, b.x, c.x)); x++)
        for (let y = cell(lower(origin.y, b.y, c.y)); y <= cell(upper(origin.y, b.y, c.y)); y++)
          for (let z = cell(lower(origin.z, b.z, c.z)); z <= cell(upper(origin.z, b.z, c.z)); z++) {
            const id = key(x, y, z)
            const bucket = grid.get(id)
            if (bucket) bucket.push(face)
            else grid.set(id, [face])
          }
    }
  }
  function covered(origin: Point, direction: Point, region: number, opening = false, shell = false) {
    const range = shell ? (region < 16 ? 0.065 : 0.062) : region >= 16 ? 0.06 : 0.022
    const bounds = (value: number, axis: number) => {
      const start = value - 0.004 * axis,
        end = start + range * axis
      return [cell(lower(start, end)), cell(upper(start, end))] as const
    }
    const [left, right] = bounds(origin.x, direction.x),
      [bottom, top] = bounds(origin.y, direction.y),
      [back, front] = bounds(origin.z, direction.z)
    for (let x = left; x <= right; x++)
      for (let y = bottom; y <= top; y++)
        for (let z = back; z <= front; z++) {
          const faces = grid.get(key(x, y, z))
          if (!faces) continue
          for (const face of faces)
            if (
              (shell
                ? face.region >= 16 && face.region > region && dot3D(face.normal, direction) > 0.25
                : face.region >= 16
                  ? face.region > region && (region >= 16 || dot3D(face.normal, direction) > 0.1)
                  : !opening && region >= 16 && dot3D(face.normal, direction) < -0.55) &&
              hit(face, origin, direction, range)
            )
              return shell ? face.region : true
        }
    return false
  }
  return (origin: Point, normal: Point, region: number, opening = false, mode: Coverage = 'contact') => {
    if (bound && region >= outer) return false
    if (mode !== 'enclosure' && covered(origin, normal, region, opening)) {
      if (mode !== 'cuff') return true
      // Skin bordering a cuff can become visible as the joint folds.
      for (const dy of [-0.018, 0.018])
        if (!covered({ ...origin, y: origin.y + dy }, normal, region, true)) return false
      return true
    }
    // Require a complete patch of outward-facing fabric beyond the ordinary contact range.
    const layer = (mode === 'both' || mode === 'enclosure') && covered(origin, normal, region, true, true)
    if (!layer) return false
    for (const axis of ['x', 'y', 'z'] as const)
      for (const delta of [-0.014, 0.014])
        if (layer !== covered({ ...origin, [axis]: origin[axis] + delta }, normal, region, true, true)) return false
    return true
  }
}

export function boundaries(mesh: Mesh3D) {
  const counts = new Map<number, number>()
  const edge = (a: number, b: number) => lower(a, b) * mesh.positions.length + upper(a, b)
  const { indices } = mesh
  for (let i = 0; i < indices.length; i++) {
    const id = edge(indices[i]!, indices[i % 3 === 2 ? i - 2 : i + 1]!)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return (corners: number[]) =>
    corners.flatMap((a, i) => {
      const b = corners[(i + 1) % 3]!
      if (counts.get(edge(a, b)) !== 1) return []
      const start = vertexPoint(mesh.positions, a)
      const delta = subtract3D(vertexPoint(mesh.positions, b), start)
      return [{ start, tangent: normalize3D(delta), length: Math.sqrt(dot3D(delta, delta)) }]
    })
}
export type Border = ReturnType<ReturnType<typeof boundaries>>
export function samplePoint(values: number[], corners: number[], shares: number[]) {
  const axis = (offset: number) =>
    corners.reduce((sum, vertex, i) => sum + shares[i]! * values[3 * vertex + offset]!, 0)
  return { x: axis(0), y: axis(1), z: axis(2) }
}
// Pick the least crowded of several uniform samples. Neighbouring triangles
// share a grid so narrow faces and UV seams do not create rows of gaps.
export function spread(random: () => number, cell: number) {
  const grid = new Map<number, number[]>()
  return (positions: number[], corners: number[], radius: number) => {
    let best = -1,
      selected = 0
    let shares: number[] = [],
      point: number[] = []
    for (let trial = 0; trial < 8; trial++) {
      const root = Math.sqrt(random()),
        third = random()
      const candidate = [1 - root, root * (1 - third), root * third]
      const axis = (i: number) =>
        corners.reduce((sum, vertex, j) => sum + positions[vertex * 3 + i]! * candidate[j]!, 0)
      const x = axis(0),
        y = axis(1),
        z = axis(2)
      const column = Math.floor(x / cell),
        row = Math.floor(y / cell),
        depth = Math.floor(z / cell)
      const limit = clamp(radius, 0, cell) ** 2
      let distance = limit
      for (let a = column - 1; a <= column + 1; a++)
        for (let b = row - 1; b <= row + 1; b++)
          for (let c = depth - 1; c <= depth + 1; c++) {
            const near = grid.get(key(a, b, c))
            if (!near) continue
            for (let i = 0; i < near.length; i += 3)
              distance = clamp((x - near[i]!) ** 2 + (y - near[i + 1]!) ** 2 + (z - near[i + 2]!) ** 2, 0, distance)
          }
      if (distance <= best) continue
      best = distance
      shares = candidate
      point = [x, y, z]
      selected = key(column, row, depth)
      if (best >= limit) break
    }
    const bucket = grid.get(selected) ?? []
    bucket.push(...point)
    grid.set(selected, bucket)
    return shares
  }
}

export function spacing(region: number, density: { face: number; hands: number }) {
  if (region === 4 || (region >= 8 && region <= 10))
    return (region === 8 ? 0.00102 : region === 9 ? 0.00108 : 0.002) * Math.sqrt(4 / density.face)
  if (region >= 16) return 0.0029
  if (region === 2 || region === 3) return 0.0032 * Math.sqrt(3 / density.hands)
  return region === 5 ? 0.0028 : region === 1 ? 0.0032 : 0.0042
}

export function outfitSlot(mesh: Mesh3D) {
  const { extras } = mesh
  return extras && typeof extras === 'object' && 'automataSlot' in extras ? extras.automataSlot : undefined
}

// Bending stretches the waist and the outside of both sleeves, including side-facing panels.
export function coatDensity(skin: Skin3D, part: number, corners: number[], back: boolean) {
  const { joints, weights } = skin.primitives[part]!
  const names = new Set<string>()
  for (const i of corners)
    for (let k = 4 * i; k < 4 * i + 4; k++) if (weights[k]) names.add(skin.joints[joints[k]!]!.name)
  if (names.has('pelvis') && names.has('spine_01')) return back ? 7 : 2
  if (names.has('pelvis')) return back ? 2 : 1
  return [...names].some((name) => name.includes('arm_')) ? 2 : 1
}
