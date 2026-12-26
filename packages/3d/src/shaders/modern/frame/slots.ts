import { lightRows, filmLayout, drawView, cascadeRows, pointRows, contactStart } from './layout.ts'
import { figureRows } from '../../shared/layout.ts'
import { mat4, element, vec3, dot } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { matrixAt, type Triple, type Rows, type Scalar } from '../../shared/records.ts'
import { filmSharpness } from '../../shared/slots.ts'

export const previousClipTransform = (draw: Rows) => matrixAt(draw, figureRows.previousClip.index)
export const drawEye = (draw: Rows) => draw(drawView.index).xyz

export const filmSlots = (film: Rows) => ({
  get sharpness() {
    return filmSharpness(film)
  },
  get projection() {
    return matrixAt(film, filmLayout.projection.index)
  },
  get time() {
    return film(filmLayout.lens.index).y
  },
  get hasFixedExposure() {
    return film(filmLayout.lens.index).w
  },
  get fogColour() {
    return film(filmLayout.fog.index).rgb
  },
  get fogDensity() {
    return film(filmLayout.fog.index).w
  },
  get fogFalloff() {
    return film(filmLayout.viewport.index).x
  },
  get hasPreviousFrame() {
    return film(filmLayout.viewport.index).y
  },
  get eye() {
    return film(filmLayout.eye.index).xyz
  },
  get waterHeight() {
    return film(filmLayout.eye.index).w
  },
  get waterBounds() {
    return film(filmLayout.waterBounds.index)
  },
  get waterFlow() {
    return film(filmLayout.water.index).xy
  },
  get waterDepth() {
    return film(filmLayout.water.index).z
  },
  get hasWater() {
    return film(filmLayout.water.index).w
  },
  get jitter() {
    return film(filmLayout.jitter.index).xy
  },
  get emissionGain() {
    return film(filmLayout.jitter.index).z
  },
  get bloomGain() {
    return film(filmLayout.jitter.index).w
  },
  get bounceGain() {
    return film(filmLayout.bounce.index).x
  },
})
export type Film = ReturnType<typeof filmSlots>

type Index = Node<'int'>
export const modernLightSlots = (lights: Rows) => ({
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
  pointPositionRange: (index: Index) => lights(index.mul(pointRows).add(lightRows.points.index)),
  pointColourShadow: (index: Index) => lights(index.mul(pointRows).add(lightRows.points.index + 1)),
  contactStart,
  contactPool: (index: Index) => lights(index),
  contactStrength: (index: Index) => lights(index.add(1)),
})
