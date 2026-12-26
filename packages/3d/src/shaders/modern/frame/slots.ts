import { mat4, element } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { matrixAt, type Rows, type Scalar } from '../../shared/records.ts'
import { filmSharpness } from '../../shared/slots.ts'

export const previousClipTransform = (draw: Rows) => matrixAt(draw, 24)
export const drawEye = (draw: Rows) => draw(9).xyz

export const filmSlots = (film: Rows) => ({
  get sharpness() {
    return filmSharpness(film)
  },
  get projection() {
    return matrixAt(film, 8)
  },
  get time() {
    return film(4).y
  },
  get hasFixedExposure() {
    return film(4).w
  },
  get fogColour() {
    return film(5).rgb
  },
  get fogDensity() {
    return film(5).w
  },
  get fogFalloff() {
    return film(6).x
  },
  get hasPreviousFrame() {
    return film(6).y
  },
  get eye() {
    return film(7).xyz
  },
  get waterHeight() {
    return film(7).w
  },
  get waterBounds() {
    return film(12)
  },
  get waterFlow() {
    return film(13).xy
  },
  get waterDepth() {
    return film(13).z
  },
  get hasWater() {
    return film(13).w
  },
  get jitter() {
    return film(14).xy
  },
  get emissionGain() {
    return film(14).z
  },
  get bloomGain() {
    return film(14).w
  },
  get bounceGain() {
    return film(15).x
  },
})
export type Film = ReturnType<typeof filmSlots>

type Index = Node<'int'>
export const modernLightSlots = (lights: Rows) => ({
  get sunDirection() {
    return lights(0).xyz
  },
  get sunHeight() {
    return lights(0).y
  },
  get pointCount() {
    return lights(0).w
  },
  get sunRadiance() {
    return lights(1).rgb
  },
  get skyMaxLevel() {
    return lights(1).w
  },
  get cascadeCount() {
    return lights(3).x
  },
  get shadowSize() {
    return lights(3).y
  },
  get filterWidth() {
    return lights(3).z
  },
  get eye() {
    return lights(20).xyz
  },
  get ambientStrength() {
    return lights(20).w
  },
  cascadeRadius: (index: Index) => element(lights(2) as never, index) as unknown as Scalar,
  cascadeView(index: Index) {
    const start = index.mul(4).add(4)
    return mat4(lights(start), lights(start.add(1)), lights(start.add(2)), lights(start.add(3)))
  },
  pointPositionRange: (index: Index) => lights(index.mul(2).add(21)),
  pointColourShadow: (index: Index) => lights(index.mul(2).add(22)),
  contactStart: (limit: number) => 21 + limit * 2,
  contactPool: (index: Index) => lights(index),
  contactStrength: (index: Index) => lights(index.add(1)),
})
