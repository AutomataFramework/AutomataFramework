import type { RenderOwner } from '@automataframework/core/render'
import {
  CustomBlending,
  OneFactor,
  ZeroFactor,
  Matrix4,
  NodeMaterial,
  QuadMesh,
  Vector2,
  Vector3,
  Vector4,
} from 'three/webgpu'
import { Fn, ivec2, length, texture, textureLoad, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { attachment } from '../geometry/attachment.ts'
import { invert3D, transform, type Matrix4 as WorldMatrix } from '../geometry/matrix.ts'
import { cameraAxes } from '../cameras/camera.ts'
import { hasLate, lateLayers } from '../render-graph/late.ts'
import type { FrameView3D, RenderNode } from '../render-graph/types.ts'
import type { LightVolume } from '../scene/volumes/light.ts'
import type { Pair, Scalar } from '../shaders/shared/records.ts'
import { beam, segment } from './beam.ts'
import { cone } from './cone.ts'
import { halo } from './halo.ts'

const closed = attachment<RenderOwner, ReadonlySet<string>>()

/** Replace the doors and partitions that block presentation volumes on this view.
 * @param owner - Render owner for this view.
 * @param ids - Box identifiers to close. Pass an empty collection to open all boxes.
 */
export function setClosedBoxes3D(owner: RenderOwner, ids: Iterable<string>): void {
  closed.set(owner, new Set(ids))
}

export function visibleVolume(owner: RenderOwner, volume?: LightVolume) {
  return volume &&
    volume.strength > 0 &&
    volume.length > 0 &&
    volume.radius > 0 &&
    !(volume.door && closed.get(owner)?.has(volume.door))
    ? volume
    : undefined
}

function program(owner: RenderOwner, shape: LightVolume['shape']) {
  const material = new NodeMaterial()
  const quad = new QuadMesh(material)
  const depth = texture(owner.targets.get('depth').texture)
  const size = uniform(new Vector2())
  const inverse = uniform(new Matrix4())
  const local = uniform(new Matrix4())
  const colour = uniform(new Vector3())
  const dimensions = uniform(new Vector3())
  const lamp = uniform(new Vector4())
  const card = uniform(new Vector2())
  material.name = 'light volume ' + shape
  material.transparent = true
  material.blending = CustomBlending
  material.blendSrc = material.blendDst = material.blendDstAlpha = OneFactor
  material.blendSrcAlpha = ZeroFactor
  material.depthTest = material.depthWrite = false
  const at = (point: Pair) => textureLoad(depth, ivec2(point.mul(size).clamp(0, size.sub(1)))).r
  const light = (value: Scalar) => vec4(colour.mul(value), 0)
  material.fragmentNode = Fn(() => {
    const pixel = uv()
    if (shape === 'halo') return light(halo(pixel, lamp, card, at))
    const unproject = (z: Scalar | number) => {
      const point = inverse.mul(vec4(pixel.mul(vec2(2, -2)).add(vec2(-1, 1)), z, 1))
      return point.xyz.div(point.w.max(1e-8))
    }
    const start = unproject(0)
    const ray = unproject(at(pixel)).sub(start)
    const distance = length(ray)
    const direction = ray.div(distance.max(1e-8))
    const origin = local.mul(vec4(start, 1)).xyz
    const slope = local.mul(vec4(direction, 0)).xyz
    const scale = vec3(dimensions.x, dimensions.y.negate(), dimensions.x)
    const hit = segment(origin.div(scale), slope.div(scale), distance, shape === 'cone')
    const fade = distance.sub(hit.near).div(dimensions.z.max(0.0001)).saturate()
    const speed = length(slope).max(1e-8)
    const scatter =
      shape === 'beam'
        ? beam(hit, dimensions.x.div(speed))
        : cone(origin, slope.div(speed), hit.near.mul(speed), hit.far.mul(speed), dimensions.x)
    return light(scatter.mul(fade))
  })()
  return {
    draw(frame: FrameView3D, volume: LightVolume, world: WorldMatrix) {
      const { radius, strength } = volume
      const projection = frame.draws.projection
      if (shape === 'halo') {
        const centre = { x: world[12]!, y: world[13]!, z: world[14]! }
        const { x, y, z, w } = transform(projection, centre)
        if (w <= 0 || z < 0 || z > w) return false
        const { right, up } = cameraAxes(frame.camera)
        lamp.value.set((1 + x / w) / 2, (1 - y / w) / 2, z / w, 0)
        const extent = (radius * new Vector3().setFromMatrixColumn(local.value.fromArray(world), 0).length()) / (2 * w)
        if (!(extent > 0)) return false
        card.value.set(transform(projection, right, 0).x, transform(projection, up, 0).y).multiplyScalar(extent)
      } else {
        const matrix = invert3D(world)
        if (!matrix) return false
        inverse.value.fromArray(projection).invert()
        local.value.fromArray(matrix)
        dimensions.value.set(radius, volume.length, volume.soft ?? 0.5)
      }
      size.value.set(frame.width, frame.height)
      colour.value.fromArray(volume.colour).multiplyScalar(strength)
      depth.value = owner.targets.get('depth').texture
      quad.render(owner.renderer)
      return true
    },
    destroy: () => material.dispose(),
  }
}

export function lightVolumes(owner: RenderOwner, nodes: readonly RenderNode[]) {
  const cards = nodes.find((node) => node.when === hasLate)
  if (!cards) return
  const programs = new Map<string, ReturnType<typeof program>>()
  lateLayers.set(cards, {
    active: ({ draws }) =>
      !!draws.scene?.objects.some(
        ({ visible, components }) =>
          visible && visibleVolume(owner, components?.lightVolume3D as LightVolume | undefined),
      ),
    draw(_, frame) {
      const scene = frame.draws.scene!
      let count = 0
      for (const { visible, components, world, id } of scene.objects) {
        const volume = visible && visibleVolume(owner, components?.lightVolume3D as LightVolume | undefined)
        if (!volume) continue
        const pass = programs.get(volume.shape) ?? program(owner, volume.shape)
        programs.set(volume.shape, pass)
        if (pass.draw(frame, volume, scene.currentWorld?.(id) ?? world)) count++
      }
      return count
    },
    destroy() {
      for (const pass of programs.values()) pass.destroy()
      programs.clear()
    },
  })
}
