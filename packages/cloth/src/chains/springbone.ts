import { length2D, secondsFromTicks, type Vector3D } from '@automataframework/core'
import type { BoneRows, ClothCollider, SecondaryFigure, SecondaryMotion } from '@automataframework/3d'
import { Object3D, Vector3 } from 'three/webgpu'
import {
  VRMSpringBoneManager,
  VRMSpringBoneJoint,
  VRMSpringBoneCollider,
  VRMSpringBoneColliderShapeSphere,
  VRMSpringBoneColliderShapeCapsule,
  VRMSpringBoneColliderShapePlane,
} from '@pixiv/three-vrm-springbone'
import { proxies } from './proxies.ts'

const seconds = secondsFromTicks(1)
const vector = (point?: Vector3D) => (point ? new Vector3().copy(point) : new Vector3())
function collider(value: ClothCollider) {
  const offset = vector(value.offset3D)
  switch (value.shape) {
    case 'ball':
      return new VRMSpringBoneCollider(new VRMSpringBoneColliderShapeSphere({ offset, radius: value.radius }))
    case 'capsule':
      return new VRMSpringBoneCollider(
        new VRMSpringBoneColliderShapeCapsule({ offset, tail: vector(value.tail3D), radius: value.radius }),
      )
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
      if (elapsed && (objects.length || figure.colliders.length || group.colliders.length)) {
        group.colliders = objects.concat(figure.colliders).map(collider)
        for (const surface of group.colliders) surface.updateWorldMatrix(false, false)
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
      proxy.draw(bones, offsets)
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
      current.step(bones, tick, offsets, wind, figure.lessMotion || !enabled, objects)
      record(current.count)
    },
  } satisfies SecondaryMotion & { reset(): void; prepare(colliders: readonly ClothCollider[], motion: boolean): void }
}
