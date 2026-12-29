import { clamp } from '@automataframework/core'
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu'
import type { BoneRows, SecondaryFigure } from '@automataframework/3d'

type Spring = SecondaryFigure['springs'][number]
const down = new Vector3(0, -1, 0)
const identity = new Quaternion()

export function skinned(rows: BoneRows, { joints, weights, position: [x, y, z] }: Spring, result: Vector3) {
  result.setScalar(0)
  for (let i = 0; i < 4; i++) {
    const weight = weights[i]!
    if (!weight) continue
    const start = joints[i]! * 12
    for (let axis = 0; axis < 3; axis++) {
      const row = start + axis * 4
      result.setComponent(
        axis,
        result.getComponent(axis) +
          weight * (rows[row]! * x + rows[row + 1]! * y + rows[row + 2]! * z + rows[row + 3]!),
      )
    }
  }
}

function matrix(rows: BoneRows, index: number) {
  const at = index * 12
  return new Matrix4().set(
    rows[at]!,
    rows[at + 1]!,
    rows[at + 2]!,
    rows[at + 3]!,
    rows[at + 4]!,
    rows[at + 5]!,
    rows[at + 6]!,
    rows[at + 7]!,
    rows[at + 8]!,
    rows[at + 9]!,
    rows[at + 10]!,
    rows[at + 11]!,
    0,
    0,
    0,
    1,
  )
}
function proxyPoint() {
  return { tip: new Object3D(), rest: new Vector3(), orientation: new Quaternion() }
}
type Point = ReturnType<typeof proxyPoint>
function segment(parent: Point, child: Point) {
  // Give siblings independent pivots. Only the pivot rotates under springbone.
  const basis = new Object3D(),
    pivot = new Object3D()
  parent.tip.add(basis)
  basis.add(pivot)
  pivot.add(child.tip)
  const direction = new Vector3()
  return {
    pivot,
    tip: child.tip,
    align() {
      direction.subVectors(child.rest, parent.rest)
      const length = direction.length()
      child.tip.position.set(0, -length, 0)
      child.orientation.setFromUnitVectors(down, direction.normalize())
      basis.quaternion.copy(parent.orientation).invert().multiply(child.orientation)
    },
  }
}
type Link = ReturnType<typeof segment> & { stiffness: number; damping: number; gravity: number; followRow?: boolean }

function jointLine(figure: SecondaryFigure, chain: SecondaryFigure['chains'][number], links: Link[]) {
  const { rig, order } = figure
  const indices = chain.joints.map((name) => rig.joints.findIndex((joint) => joint.name === name))
  const rows = indices.map((index) => order.indexOf(index))
  if (!rows.length || rows.includes(-1)) return
  const points = Array.from({ length: rows.length + 1 }, proxyPoint)
  const segments = rows.map((_, index) => segment(points[index]!, points[index + 1]!))
  for (const link of segments)
    links.push({ ...link, stiffness: chain.stiffness, damping: chain.damping, gravity: chain.gravity })
  const affected = order.map((index) => {
    for (let joint = index; joint >= 0; joint = rig.joints[joint]!.parent) {
      const ancestor = indices.indexOf(joint)
      if (ancestor >= 0) return ancestor
    }
    return -1
  })
  const changes = rows.map(() => new Matrix4())
  return {
    root: points[0]!.tip,
    pose(bones: BoneRows) {
      for (const [index, row] of rows.entries()) {
        const joint = rig.joints[indices[index]!]!
        const world = matrix(bones, row).multiply(new Matrix4().fromArray(joint.bind))
        points[index]!.rest.setFromMatrixPosition(world)
        if (index === rows.length - 1) points[index + 1]!.rest.set(0, -0.07, 0).applyMatrix4(world)
      }
      points[0]!.tip.position.copy(points[0]!.rest)
      for (const link of segments) link.align()
    },
    draw(bones: BoneRows, weight: number) {
      const blend = clamp(weight, 0, 1)
      const rotation = new Quaternion()
      for (const [index, link] of segments.entries()) {
        const { rest } = points[index]!,
          next = points[index + 1]!
        rotation.copy(identity).slerp(link.pivot.quaternion, blend)
        rotation.premultiply(next.orientation).multiply(next.orientation.clone().invert())
        const change = changes[index]!.makeRotationFromQuaternion(rotation)
        change.setPosition(rest.clone().sub(rest.clone().applyMatrix4(change)))
        if (index) change.premultiply(changes[index - 1]!)
      }
      for (const [row, index] of affected.entries()) {
        if (index < 0) continue
        const values = matrix(bones, row).premultiply(changes[index]!).transpose().elements
        for (let i = 0; i < 12; i++) bones[row * 12 + i] = values[i]!
      }
    },
  }
}

export type RowResponse = (index: number) => { stiffness: number; damping: number }
export function proxies(figure: SecondaryFigure, response?: RowResponse) {
  const links: Link[] = []
  const roots: Object3D[] = []
  const points = figure.springs.map(proxyPoint)
  const segments = figure.springs.map((spring, index) => {
    const current = points[index]!
    if (spring.pinned || spring.parent < 0) {
      roots.push(current.tip)
      return
    }
    const link = segment(points[spring.parent]!, current)
    const stiffness = { hair: 1.4, hem: 3, soft: 6 }[spring.region]
    if (response) {
      const followRow = !figure.springs[spring.parent]!.pinned
      links.push({ ...link, ...response(index), gravity: 1, followRow })
    } else links.push({ ...link, stiffness, damping: 0.32, gravity: 0.03 })
    return link
  })
  const lines = figure.chains.map((chain) => jointLine(figure, chain, links))
  for (const line of lines) if (line) roots.push(line.root)
  const movingRoots = new Set(
    figure.springs.flatMap((spring, index) => (segments[index] && !segments[spring.parent] ? [spring.parent] : [])),
  )
  return {
    links,
    count: movingRoots.size + lines.filter(Boolean).length,
    pose(bones: BoneRows) {
      for (const [index, spring] of figure.springs.entries()) {
        const { rest, tip } = points[index]!
        skinned(bones, spring, rest)
        const link = segments[index]
        if (link) link.align()
        else tip.position.copy(rest)
      }
      for (const line of lines) line?.pose(bones)
      for (const root of roots) root.updateMatrixWorld(true)
    },
    draw(bones: BoneRows, offsets: Float32Array, clear: (point: Vector3) => void) {
      const delta = new Vector3()
      for (const [index, { rest, tip }] of points.entries()) {
        if (!segments[index]) continue
        delta.setFromMatrixPosition(tip.matrixWorld)
        clear(delta)
        delta.sub(rest).toArray(offsets, index * 3)
      }
      lines.forEach((line, index) => line?.draw(bones, figure.chains[index]!.weight ?? 1))
    },
  }
}
