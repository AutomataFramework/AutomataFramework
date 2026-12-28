import { add3D, normalize3D, scale3D, subtract3D, length3D } from '@automataframework/core'
import { smoothNormals3D } from '../body/body.ts'
import { type Mesh, point, clearVertex } from '../garment-support/clearance.ts'
import { blendTwo } from '../garment-refine/refine.ts'
import type { Fitting3D } from '../garment-drape/fitting.ts'
import { blend3D } from '../garment-detail/patch.ts'
import { facets3D, cast3D } from '../garment-sew/cast.ts'
import { contactGrid } from '../garment-sew/stack.ts'

export function facets(layer: Mesh) {
  const vertices = Array.from({ length: layer.positions.length / 3 }, (_, i) => ({
    point: point(layer.positions, i),
    normal: point(layer.normals, i),
    joints: [0, 1, 2, 3].map((slot): [number, number] => [layer.joints[4 * i + slot]!, layer.weights[4 * i + slot]!]),
  }))
  return facets3D(vertices, layer.indices)
}
// The front of the trouser fork sits behind a long coat's split hem.
// Pull only the overlap inwards and stop at the first clear allowance.
export function tuckWaist(fitting: Fitting3D, legs: Mesh) {
  const { axis, joint, crotch } = fitting.figure()
  const poses = fitting.settle().poses.slice()
  for (let i = 0; i < legs.positions.length / 3; i++) {
    const p = point(legs.positions, i)
    if (p.y > joint('pelvis').y || p.y < crotch - 0.04 || p.z <= axis.z || Math.abs(p.x - axis.x) > 0.09) continue
    const ray = normalize3D({ x: p.x - axis.x, y: 0, z: p.z - axis.z })
    for (let mm = 14; mm > 0; mm -= 2) {
      const q = add3D(p, scale3D(ray, -mm / 1000))
      if (!clearVertex(poses, legs, i, q, true)) continue
      legs.positions.set([q.x, q.y, q.z], 3 * i)
      break
    }
  }
  legs.normals = smoothNormals3D(legs.positions, legs.indices)
}

export function tuckBoots(
  fitting: Fitting3D,
  legs: Mesh,
  boots: Mesh & { patches: { nu: number; nv: number }[] },
  panels: number,
) {
  const figure = fitting.figure()
  const count = boots.patches.slice(0, panels).reduce((sum, p) => sum + p.nu * p.nv, 0)
  const shaft = facets({ ...boots, indices: boots.indices.filter((i) => i < count) })
  const left = shaft.filter(([a]) => a.point.x > figure.axis.x)
  const right = shaft.filter(([a]) => a.point.x < figure.axis.x)
  const bootTop = Math.max(...shaft.map(([v]) => v.point.y))
  for (let i = 0; i < legs.positions.length / 3; i++) {
    const p = point(legs.positions, i)
    if (p.y > bootTop + 0.015) continue
    const tube = figure.leg(p.x > figure.axis.x ? 1 : -1)
    const { center, turn } = tube.near(p)
    const origin = { ...center, y: Math.min(p.y, bootTop - 0.004) }
    const delta = subtract3D(p, { ...center, y: p.y })
    const ray = normalize3D(delta)
    const side = p.x > figure.axis.x ? left : right
    const bootR = Math.min(
      ...[origin.y, bootTop - 0.01, bootTop - 0.02, bootTop - 0.03, bootTop - 0.04].map(
        (y) => cast3D({ ...origin, y }, ray, side)?.distance ?? Infinity,
      ),
    )
    if (!Number.isFinite(bootR)) continue
    const radius = Math.max(tube.radius(p.y, turn) + 0.004, bootR - 0.006)
    if (radius >= length3D(delta)) continue
    const next = add3D({ ...center, y: p.y }, scale3D(ray, radius))
    legs.positions.set([next.x, next.y, next.z], 3 * i)
  }
  legs.normals = smoothNormals3D(legs.positions, legs.indices)
}

export function syncStacked(fitting: Fitting3D, inner: Mesh, outer: Mesh) {
  const { axis } = fitting.figure()
  const order = fitting.settle().poses.slice()
  function follow(mesh: Mesh, source: Mesh) {
    const surface = contactGrid(facets(source), 0.3)
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      const p = point(mesh.positions, i)
      const ray = normalize3D({ x: p.x - axis.x, y: 0, z: p.z - axis.z })
      const hit = surface(p, ray) ?? surface.nearest(p, ray)
      if (!hit) continue
      const { joints } = blend3D(hit.facet.map((v, k) => [v, hit.shares[k]!]))
      const original = { joints: mesh.joints.slice(i * 4, i * 4 + 4), weights: mesh.weights.slice(i * 4, i * 4 + 4) }
      const target = { joints: joints.map(([j]) => j), weights: joints.map(([, w]) => w) }
      for (const alpha of [1, 0.75, 0.5, 0.25]) {
        const skin = blendTwo(original, target, alpha)
        if (!clearVertex(order, skin, 0, p, true)) continue
        for (let k = 0; k < 4; k++) {
          mesh.joints[4 * i + k] = skin.joints[k]!
          mesh.weights[4 * i + k] = skin.weights[k]!
        }
        break
      }
    }
  }
  follow(inner, outer)
  follow(outer, inner)
}
