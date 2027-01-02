import type { FigureDeformer } from '@automataframework/3d'
import { uniform, vec3 } from 'three/tsl'
import { hit } from './marks.ts'

export function dent() {
  const depth = uniform(0)
  const deformer: FigureDeformer = {
    id: 'sample.dent',
    stage: 'afterSkin',
    order: 1,
    node(point) {
      const distance = point.position.sub(vec3(hit.x, hit.y, 0)).length()
      const shift = distance.smoothstep(0.2, 0.4).oneMinus().mul(depth)
      return { ...point, position: point.position.sub(vec3(shift, 0, 0)) }
    },
  }
  return {
    deformer,
    press() {
      depth.value = 0.18
    },
  }
}
