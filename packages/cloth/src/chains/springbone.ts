import { length2D, secondsFromTicks, type Vector3D } from '@automataframework/core'
import type { BoneRows, ClothCollider, SecondaryFigure, SecondaryMotion } from '@automataframework/3d'
import { Object3D, Vector3, type Matrix4 } from 'three/webgpu'
import {
  VRMSpringBoneManager,
  VRMSpringBoneJoint,
  VRMSpringBoneCollider,
  VRMSpringBoneColliderShapeSphere,
  VRMSpringBoneColliderShapeCapsule,
  VRMSpringBoneColliderShapePlane,
} from '@pixiv/three-vrm-springbone'
import { poseBodyColliders } from '../components/pose.ts'
import { proxies } from './proxies.ts'

const seconds = secondsFromTicks(1)
const vector = (point?: Vector3D) => (point ? new Vector3().copy(point) : new Vector3())
class Sphere extends VRMSpringBoneColliderShapeSphere {
  override calculateCollision(matrix: Matrix4, point: Vector3, radius: number, normal: Vector3) {
    const gap = super.calculateCollision(matrix, point, radius, normal)
    if (gap < 0 && !Number.isFinite(normal.x)) normal.set(1, 0, 0)
    return gap
  }
}

class Capsule extends VRMSpringBoneColliderShapeCapsule {
  override calculateCollision(matrix: Matrix4, point: Vector3, radius: number, normal: Vector3) {
    const gap = super.calculateCollision(matrix, point, radius, normal)
    // On the axis springbone normalizes a zero vector. Pick a perpendicular even for a sphere.
    if (gap < 0 && !Number.isFinite(normal.x)) {
      normal.set(this.offset.y - this.tail.y, this.tail.x - this.offset.x, 0).normalize()
      if (!normal.lengthSq()) normal.set(1, 0, 0)
    }
    return gap
  }
}

function collider(value: ClothCollider) {
  const offset = vector(value.offset3D)
  switch (value.shape) {
    case 'ball':
      return new VRMSpringBoneCollider(new Sphere({ offset, radius: value.radius }))
    case 'capsule':
      return new VRMSpringBoneCollider(new Capsule({ offset, tail: vector(value.tail3D), radius: value.radius }))
    case 'plane':
      return new VRMSpringBoneCollider(
        new VRMSpringBoneColliderShapePlane({ offset, normal: vector(value.normal3D).normalize() }),
      )
  }
}

// Follow the preceding row's position. Inheriting its rotation compounds the swing down long sheets.
class SheetJoint extends VRMSpringBoneJoint {
  private followRow() {
    this.center ??= new Object3D()
    this.center.matrixWorld.copyPosition(this.bone.matrixWorld)
  }
  override setInitState() {
    this.followRow()
    super.setInitState()
  }
  override update(delta: number) {
    this.followRow()
    super.update(delta)
  }
}

export function actor(figure: SecondaryFigure, response?: { stiffness: number; damping: number }) {
  const proxy = proxies(figure, response)
  const manager = new VRMSpringBoneManager()
  const group = { colliders: [] as VRMSpringBoneCollider[] }
  const joints = proxy.links.map(({ pivot, tip, followRow }) => {
    const Joint = followRow ? SheetJoint : VRMSpringBoneJoint
    const joint = new Joint(pivot, tip, {}, [group])
    manager.addJoint(joint)
    return joint
  })
  // Springbone restores link length after contact, which can pull the drawn tip back inside.
  const normal = new Vector3()
  function clear(point: Vector3) {
    for (let pass = 0; pass < 8; pass++) {
      let moved = false
      for (const surface of group.colliders) {
        const gap = surface.shape.calculateCollision(surface.colliderMatrix, point, 0, normal)
        if (!(gap < 0) || !Number.isFinite(normal.x + normal.y + normal.z)) continue
        point.addScaledVector(normal, 1e-6 - gap)
        moved = true
      }
      if (!moved) break
    }
  }
  let last = NaN
  let initializedAt = NaN
  return {
    count: proxy.count,
    chains: figure.chains,
    step(
      bones: BoneRows,
      tick: number,
      offsets: Float32Array,
      wind: (tick: number) => number,
      quiet: boolean,
      objects: readonly ClothCollider[],
    ) {
      if (!joints.length) return
      const elapsed = response ? Math.min(4, tick - last) : tick - last
      last = tick
      if (!Number.isInteger(elapsed) || elapsed < 0 || elapsed > 8) {
        initializedAt = tick
        for (const { pivot } of proxy.links) pivot.quaternion.identity()
        proxy.pose(bones)
        manager.setInitState()
      }
      if (tick === initializedAt) {
        offsets.fill(0)
        return
      }
      proxy.pose(bones)
      if (objects.length || group.colliders.length) {
        group.colliders = []
        for (const object of objects) {
          if (object.shape !== 'plane' && !Number.isFinite(object.radius)) continue
          const surface = collider(object)
          surface.updateWorldMatrix(false, false)
          group.colliders.push(surface)
        }
      }
      for (let next = tick - elapsed + 1; next <= tick; next++) {
        const breeze = wind(next) * seconds
        for (const [index, joint] of joints.entries()) {
          const { settings } = joint
          const link = proxy.links[index]!
          settings.stiffness = quiet ? Math.max(1200, link.stiffness) : link.stiffness
          settings.dragForce = quiet ? 1 : Math.min(1, link.damping)
          settings.gravityPower = length2D({ x: breeze, y: link.gravity })
          settings.gravityDir.set(breeze, -link.gravity, 0).normalize()
        }
        manager.update(seconds)
      }
      proxy.draw(bones, offsets, clear)
    },
  }
}
export function springbone(wind: (tick: number) => number, record: (count: number) => void) {
  let actors = new WeakMap<SecondaryFigure, ReturnType<typeof actor>>()
  let objects: readonly ClothCollider[] = []
  let enabled = true
  return {
    id: 'cloth',
    prepare(colliders: readonly ClothCollider[], motion: boolean) {
      objects = colliders
      enabled = motion
    },
    reset() {
      actors = new WeakMap()
    },
    release(figure) {
      actors.delete(figure)
    },
    step(figure, bones, tick, offsets) {
      let current = actors.get(figure)
      if (
        !current ||
        current.chains.length !== figure.chains.length ||
        current.chains.some((chain, index) => chain.joints !== figure.chains[index]!.joints)
      ) {
        current = actor(figure)
        actors.set(figure, current)
      }
      const surfaces = objects.concat(figure.colliders, poseBodyColliders(figure, bones))
      current.step(bones, tick, offsets, wind, figure.lessMotion || !enabled, surfaces)
      record(current.count)
    },
  } satisfies SecondaryMotion & { reset(): void; prepare(colliders: readonly ClothCollider[], motion: boolean): void }
}
