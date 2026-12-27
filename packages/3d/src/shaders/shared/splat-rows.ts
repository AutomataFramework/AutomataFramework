import { attribute, int, mat3, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { recordAt } from './records.ts'

/** Four RGBA records hold the centre, three axes and tint in file order. */
export function splatRows(texture: TextureNode) {
  const order = attribute<'uint'>('order', 'uint')
  const read = recordAt(texture)
  const start = int(order).mul(4)
  const first = read(start)
  const second = read(start.add(1))
  const third = read(start.add(2))
  return {
    order,
    centre: first.xyz,
    axes: mat3(vec3(first.w, second.xy), vec3(second.zw, third.x), third.yzw),
    tint: read(start.add(3)),
  }
}
