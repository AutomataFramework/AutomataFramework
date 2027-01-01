import { lampSlots } from '../lamps.ts'
import { lightRows, cascadeRows, contactStart } from './layout.ts'
import { mat4, element, vec3, dot } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Triple, Rows, Scalar } from '../records.ts'

type Index = Node<'int'>
export const physicalLightSlots = (lights: Rows) => ({
  get sunDirection(): Triple {
    return lights(lightRows.sun.index).xyz
  },
  get sunHeight(): Scalar {
    return lights(lightRows.sun.index).y
  },
  get pointCount(): Scalar {
    return lights(lightRows.sun.index).w
  },
  get sunRadiance(): Triple {
    return lights(lightRows.radiance.index).rgb
  },
  get skyMaxLevel(): Scalar {
    return lights(lightRows.radiance.index).w
  },
  get cellSize(): Triple {
    return vec3(lights(lightRows.across.index).w, lights(lightRows.up.index).w, lights(lightRows.back.index).w)
  },
  get centre(): Triple {
    return lights(lightRows.centre.index).xyz
  },
  relative(point: Triple): Triple {
    const delta = point.sub(this.centre)
    return vec3(
      dot(delta, lights(lightRows.across.index).xyz),
      dot(delta, lights(lightRows.up.index).xyz),
      dot(delta, lights(lightRows.back.index).xyz),
    )
  },
  get cascadeCount(): Scalar {
    return lights(lightRows.shadow.index).x
  },
  get shadowSize(): Scalar {
    return lights(lightRows.shadow.index).y
  },
  get filterWidth(): Scalar {
    return lights(lightRows.shadow.index).z
  },
  get eye(): Triple {
    return lights(lightRows.eye.index).xyz
  },
  get ambientStrength(): Scalar {
    return lights(lightRows.eye.index).w
  },
  cascadeRadius: (index: Index) => element(lights(lightRows.radii.index) as never, index) as unknown as Scalar,
  cascadeView(index: Index): Node<'mat4'> {
    const start = index.mul(cascadeRows).add(lightRows.cascades.index)
    return mat4(lights(start), lights(start.add(1)), lights(start.add(2)), lights(start.add(3)))
  },
  pointLight: (index: Index) => lampSlots(lights, index, lightRows.points.index),
  contactStart,
  contactPool: (index: Index) => lights(index),
  contactStrength: (index: Index) => lights(index.add(1)),
})
