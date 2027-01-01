import { Fn, dot, mix, vec3, vertexStage } from 'three/tsl'
import { contactShade, illuminate, pointLights, unitDirection, visibility } from '../retro/light/light.ts'
import { rows, type Lighting, type Scalar, type Triple, type Row } from '../retro/light/inputs.ts'
import { paintStream, paintedInput } from '../shared/paint.ts'

export { paintedInput }
export const paintInput = { name: 'paintControls', type: 'vec4', length: 2, feature: 'PAINTED' } as const
export const vertexFeatures = Object.freeze(['VERTEX_LAMPS', 'PAINTED_LIGHT', 'PAINTED'])

export function vertexLamps(data: Lighting, point: Triple, axis: Triple) {
  return vertexStage(pointLights(data, point, unitDirection(axis)))
}

export type Settings = Lighting & { paint?: Triple; controls?: { base: Row; shadow: Row } }
export function vertexLighting(data: Lighting, features: readonly string[], point: Triple, axis: Triple): Settings {
  if (!features.some((feature) => vertexFeatures.includes(feature))) return data
  const settings: Settings = { ...data }
  const vertex = features.includes('VERTEX_LAMPS')
  if (features.includes('PAINTED')) {
    const read = rows(data.input, paintInput.name)
    const base = read(0),
      shadow = read(1)
    settings.controls = { base, shadow }
    settings.paint = vec3(1)
    if (vertex) settings.lamps = vertexStage(pointLights(data, point, unitDirection(axis), undefined, shadow.w))
  } else if (vertex) settings.lamps = vertexLamps(data, point, axis)
  if (features.includes(paintedInput.feature)) settings.paint = paintStream(data.input)
  return settings
}

export function paintedLight(paint: Triple, lamps: Triple, shade: Scalar, base: Row, shadow: Row) {
  const ambient = base.rgb.mul(paint.min(1)).add(paint.sub(1).max(0))
  return ambient.add(lamps.mul(base.w)).mul(mix(shadow.rgb, vec3(1), shade))
}

export function surfaceLight(data: Settings, world: Triple, normal: Triple, ambient: Triple, weight: Scalar) {
  const { paint, controls } = data
  if (!paint) return illuminate(data, world, normal, ambient, weight)
  return Fn(() => {
    const axis = unitDirection(normal).toVar()
    const lamps = data.lamps ?? pointLights(data, world, axis, undefined, controls?.shadow.w)
    const contact = contactShade(data.lights, world, axis)
    if (!controls) return paint.add(lamps).mul(contact)
    const cosine = dot(axis, data.lights.sunDirectionStrength.xyz).max(0)
    const shade = contact.mul(data.cloud(world, visibility(data, world, cosine)))
    return paintedLight(paint, lamps, shade, controls.base, controls.shadow)
  })()
}
