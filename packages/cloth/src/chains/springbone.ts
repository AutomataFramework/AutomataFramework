import { velocity, type Wind } from '../components/wind.ts'
import { length3D, secondsFromTicks } from '@automataframework/core'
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

function updateCollider(previous: VRMSpringBoneCollider | undefined, value: ClothCollider) {
  const shape = previous?.shape
  let surface = previous
  if (value.shape === 'plane') {
    const plane = shape instanceof VRMSpringBoneColliderShapePlane ? shape : new VRMSpringBoneColliderShapePlane()
    plane.normal.copy(value.normal3D).normalize()
    if (plane !== shape) surface = new VRMSpringBoneCollider(plane)
  } else if (value.shape === 'capsule') {
    const capsule = shape instanceof Capsule ? shape : new Capsule()
    capsule.tail.copy(value.tail3D)
    capsule.radius = value.radius
    if (capsule !== shape) surface = new VRMSpringBoneCollider(capsule)
  } else {
    const sphere = shape instanceof Sphere ? shape : new Sphere()
    sphere.radius = value.radius
    if (sphere !== shape) surface = new VRMSpringBoneCollider(sphere)
  }
  const offset = surface!.shape.offset!
  if (value.offset3D) offset.copy(value.offset3D)
  else offset.setScalar(0)
  surface!.updateWorldMatrix(false, false)
  return surface!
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
      wind: Wind,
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
      let count = 0
      for (const object of objects) {
        if (object.shape !== 'plane' && !Number.isFinite(object.radius)) continue
        group.colliders[count] = updateCollider(group.colliders[count], object)
        count++
      }
      group.colliders.length = count
      for (let next = tick - elapsed + 1; next <= tick; next++) {
        const breeze = velocity(wind(next))
        for (const [index, joint] of joints.entries()) {
          const { settings } = joint
          const link = proxy.links[index]!
          settings.stiffness = quiet ? Math.max(1200, link.stiffness) : link.stiffness
          settings.dragForce = quiet ? 1 : Math.min(1, link.damping)
          settings.gravityDir.copy(breeze).multiplyScalar(seconds)
          settings.gravityDir.y -= link.gravity
          settings.gravityPower = length3D(settings.gravityDir)
          settings.gravityDir.normalize()
        }
        manager.update(seconds)
      }
      proxy.draw(bones, offsets, clear)
    },
  }
}
export function springbone(wind: Wind, record: (count: number) => void) {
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
