import {
  Fn,
  If,
  Loop,
  float,
  instanceIndex,
  int,
  ivec2,
  mat4,
  storage,
  texture,
  textureLoad,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { BufferAttribute, Texture } from 'three/webgpu'

export const header = 20
export const stride = 8
export const words = 5

export function visibilityKernel(records: BufferAttribute, commands: BufferAttribute, levels: Texture[]) {
  const input = storage(records, 'vec4').toReadOnly()
  const output = storage(commands, 'uint')
  const pyramid = levels.map((level) => texture(level))
  return Fn(() => {
    const projection = mat4(input.element(0), input.element(1), input.element(2), input.element(3))
    const view = input.element(4)
    const row = int(instanceIndex)
      .mul(2)
      .add(header / 4)
    const low = input.element(row)
    const high = input.element(row.add(1))
    const active = uint(1).toVar()
    If(view.z.greaterThan(0), () => {
      const minimum = vec3(1e20).toVar()
      const maximum = vec3(-1e20).toVar()
      const nearest = float(1e20).toVar()
      const farthest = float(-1e20).toVar()
      Loop(8, ({ i }) => {
        const corner = vec3(i.mod(2), i.div(2).mod(2), i.div(4))
        const clip = projection.mul(vec4(low.xyz.add(high.xyz.sub(low.xyz).mul(corner)), 1)).toVar()
        nearest.assign(nearest.min(clip.w))
        farthest.assign(farthest.max(clip.w))
        const point = clip.xyz.div(clip.w.max(0.00001))
        minimum.assign(minimum.min(point))
        maximum.assign(maximum.max(point))
      })
      If(farthest.lessThan(-0.00001), () => {
        active.assign(0)
      })
      // A box crossing the eye or near plane has no safe projected footprint.
      If(nearest.greaterThan(0.00001).and(minimum.z.greaterThan(0.00001)), () => {
        const scale = vec2(0.5, -0.5)
        const a = minimum.xy.mul(scale).add(0.5).mul(view.xy)
        const b = maximum.xy.mul(scale).add(0.5).mul(view.xy)
        const start = a.min(b).sub(view.w).floor()
        const end = a.max(b).add(view.w).floor()
        const outside = end.x
          .lessThan(0)
          .or(end.y.lessThan(0))
          .or(start.x.greaterThanEqual(view.x))
          .or(start.y.greaterThanEqual(view.y))
        If(outside.or(minimum.z.greaterThan(1.00001)), () => {
          active.assign(0)
        })
        If(view.z.greaterThan(1).and(outside.not()), () => {
          const extent = end.sub(start)
          const span = extent.x.max(extent.y)
          const level = span.lessThan(4).select(0, span.lessThan(8).select(1, 2))
          // The red channel is a lower bound on 1 - depth over the entire cell.
          for (const [index, image] of pyramid.entries()) {
            const size = 2 ** (index + 1)
            If(level.equal(index).and(span.lessThan(64)), () => {
              const first = ivec2(start.max(0).div(size))
              const last = ivec2(end.min(view.xy.sub(1)).div(size))
              const far = float(1).toVar()
              Loop({ start: first.y, end: last.y.add(1) }, { start: first.x, end: last.x.add(1) }, ({ i, j }) => {
                far.assign(far.min(textureLoad(image, ivec2(j, i)).x))
              })
              If(far.greaterThan(minimum.z.oneMinus().add(0.00001)), () => {
                active.assign(0)
              })
            })
          }
        })
      })
    })
    const base = int(instanceIndex).mul(words)
    const indexed = low.w.lessThan(0)
    output.element(base).assign(uint(low.w.abs()))
    output.element(base.add(1)).assign(active)
    output.element(base.add(2)).assign(uint(0))
    output.element(base.add(3)).assign(indexed.select(uint(0), uint(high.w)))
    output.element(base.add(4)).assign(indexed.select(uint(high.w), uint(0)))
  })()
    .compute(commands.count / words)
    .setName('visibility cull')
}
