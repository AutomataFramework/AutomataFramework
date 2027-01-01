import { Break, If, Loop, acos, cross, dot, float, int, normalize, textureSize, vec2, vec3 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { rows, type Row, type Triple } from '../shared/records.ts'
import { pictureLimit, tileColumns } from './layout.ts'

export function lampSampler(input: ShaderContext['input'], flags: readonly string[]) {
  if (!flags.includes('LAMP_PICTURES')) return
  const pictures = rows(input, 'lampPictures')
  const atlas = input('lampAtlas') as TextureNode
  return (rank: Node<'int'>, cone: Row, delta: Triple) => {
    const key = float(rank.add(1)).toVar()
    const gain = float(1).toVar()
    Loop(pictureLimit, ({ i }) => {
      const entry = pictures(i).toVar()
      If(entry.x.equal(0).or(entry.x.greaterThan(key)), () => {
        Break()
      })
      If(entry.x.equal(key), () => {
        const axis = normalize(cone.xyz).toVar()
        const ray = normalize(delta.negate()).toVar()
        const cosine = dot(axis, ray).clamp(-1, 1).toVar()
        const size = vec2(textureSize(atlas, int(0)))
        const tile = (index: Node<'float'>) => {
          const slot = index.sub(1)
          return vec2(slot.mod(tileColumns), slot.div(tileColumns).floor()).mul(size.div(tileColumns)).add(0.5)
        }
        If(entry.z.greaterThan(0), () => {
          const angle = acos(cosine).div(acos(cone.w).max(0.00001)).clamp(0, 1)
          const span = entry.w.div(65536).floor()
          const uv = tile(entry.z)
            .add(vec2(angle.mul(span), 0))
            .div(size)
          gain.mulAssign(atlas.sample(uv).level(float(0)).g)
        })
        If(entry.y.greaterThan(0), () => {
          const up = axis.y
            .abs()
            .greaterThan(0.999)
            .select(vec3(0, 0, -1), vec3(0, 1, 0))
          const right = normalize(cross(axis, up)).toVar()
          const outer = cone.w.max(0.00001)
          const scale = outer.div(outer.mul(outer).oneMinus().max(0.000001).sqrt().mul(cosine.max(0.00001)))
          const projected = vec2(dot(ray, right), dot(ray, cross(axis, right)))
            .mul(scale.mul(0.5))
            .add(0.5)
          const span = vec2(entry.w.mod(256), entry.w.div(256).floor().mod(256))
          const uv = tile(entry.y).add(projected.clamp(0, 1).mul(span)).div(size)
          gain.mulAssign(atlas.sample(uv).level(float(0)).r)
        })
        Break()
      })
    })
    return gain
  }
}
