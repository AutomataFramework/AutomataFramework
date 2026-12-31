import { lampSlots } from '../../shared/lamps.ts'
import { lightRows, cascadeRows, contactStart } from './layout.ts'
import { figureRows } from '../../shared/layout.ts'
import { mat4, element, vec3, dot } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { matrixAt, type Triple, type Rows, type Scalar } from '../../shared/records.ts'
export { filmSlots, type Film } from '../../screen/slots.ts'

export const previousClipTransform = (draw: Rows) => matrixAt(draw, figureRows.previousClip.index)
export { drawEye } from '../../surface/slots.ts'

type Index = Node<'int'>
export const physicalLightSlots = (lights: Rows) => ({
  get sunDirection() {
    return lights(lightRows.sun.index).xyz
  },
  get sunHeight() {
    return lights(lightRows.sun.index).y
  },
  get pointCount() {
    return lights(lightRows.sun.index).w
  },
  get sunRadiance() {
    return lights(lightRows.radiance.index).rgb
  },
  get skyMaxLevel() {
    return lights(lightRows.radiance.index).w
  },
  get cellSize() {
    return vec3(lights(lightRows.across.index).w, lights(lightRows.up.index).w, lights(lightRows.back.index).w)
  },
  get centre() {
    return lights(lightRows.centre.index).xyz
  },
  relative(point: Triple) {
    const delta = point.sub(this.centre)
    return vec3(
      dot(delta, lights(lightRows.across.index).xyz),
      dot(delta, lights(lightRows.up.index).xyz),
      dot(delta, lights(lightRows.back.index).xyz),
    )
  },
  get cascadeCount() {
    return lights(lightRows.shadow.index).x
  },
  get shadowSize() {
    return lights(lightRows.shadow.index).y
  },
  get filterWidth() {
    return lights(lightRows.shadow.index).z
  },
  get eye() {
    return lights(lightRows.eye.index).xyz
  },
  get ambientStrength() {
    return lights(lightRows.eye.index).w
  },
  cascadeRadius: (index: Index) => element(lights(lightRows.radii.index) as never, index) as unknown as Scalar,
  cascadeView(index: Index) {
    const start = index.mul(cascadeRows).add(lightRows.cascades.index)
    return mat4(lights(start), lights(start.add(1)), lights(start.add(2)), lights(start.add(3)))
  },
  pointLight: (index: Index) => lampSlots(lights, index, lightRows.points.index),
  contactStart,
  contactPool: (index: Index) => lights(index),
  contactStrength: (index: Index) => lights(index.add(1)),
})
