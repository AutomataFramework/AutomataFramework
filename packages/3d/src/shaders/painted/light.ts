import { environmentSampler } from '../shared/probe.ts'
import { Fn, dot, mix, vec3, vertexStage } from 'three/tsl'
import { contactShade, illuminate, pointLights, unitDirection, visibility } from '../retro/light/light.ts'
import { rows, type Lighting, type Scalar, type Triple, type Rows } from '../retro/light/inputs.ts'
import { uniformRow } from '../shared/layout.ts'
import { paintStream, paintedInput } from '../shared/paint.ts'

export { paintedInput }
export const paintInput = { name: 'paintControls', type: 'vec4', length: 2, feature: 'PAINTED' } as const
export const vertexFeatures = Object.freeze(['VERTEX_LAMPS', 'PAINTED_LIGHT', 'PAINTED'])

export function vertexLamps(data: Lighting, point: Triple, axis: Triple) {
  return vertexStage(pointLights(data, point, unitDirection(axis)))
}

const paintRows = { base: uniformRow(0), shadow: uniformRow(1) } as const
function paintSlots(read: Rows) {
  const base = read(paintRows.base.index)
  const shadow = read(paintRows.shadow.index)
  return {
    get base() {
      return base.rgb
    },
    get lampGain() {
      return base.w
    },
    get shadow() {
      return shadow.rgb
    },
    get lampFalloff() {
      return shadow.w
    },
  }
}

type PaintSlots = ReturnType<typeof paintSlots>
export type Settings = Lighting & {
  probe?: ReturnType<typeof environmentSampler>
  paint?: Triple
  controls?: PaintSlots
}
export function vertexLighting(data: Lighting, features: readonly string[], point: Triple, axis: Triple): Settings {
  if (!features.includes('IBL') && !features.some((feature) => vertexFeatures.includes(feature))) return data
  const settings: Settings = { ...data, probe: environmentSampler(data.input, features) }
  const vertex = features.includes('VERTEX_LAMPS')
  if (features.includes('PAINTED')) {
    const read = rows(data.input, paintInput.name)
    const controls = paintSlots(read)
    settings.controls = controls
    settings.paint = vec3(1)
    if (vertex)
      settings.lamps = vertexStage(pointLights(data, point, unitDirection(axis), undefined, controls.lampFalloff))
  } else if (vertex) settings.lamps = vertexLamps(data, point, axis)
  if (features.includes(paintedInput.feature)) settings.paint = paintStream(data.input)
  return settings
}

export function paintedLight(paint: Triple, lamps: Triple, shade: Scalar, { base, lampGain, shadow }: PaintSlots) {
  const ambient = base.mul(paint.min(1)).add(paint.sub(1).max(0))
  return ambient.add(lamps.mul(lampGain)).mul(mix(shadow, vec3(1), shade))
}

export function surfaceLight(data: Settings, world: Triple, normal: Triple, ambient: Triple, weight: Scalar) {
  const { controls } = data
  const light = data.probe?.(unitDirection(normal))
  const paint = light ? data.paint?.mul(light) : data.paint
  if (!paint) return illuminate(data, world, normal, light ? ambient.mul(light) : ambient, weight)
  return Fn(() => {
    const axis = unitDirection(normal).toVar()
    const lamps = data.lamps ?? pointLights(data, world, axis, undefined, controls?.lampFalloff)
    const contact = contactShade(data.lights, world, axis)
    if (!controls) return paint.add(lamps).mul(contact)
    const cosine = dot(axis, data.lights.sunDirectionStrength.xyz).max(0)
    const sun = visibility(data, world, cosine, axis)
    const shade = contact.mul(data.cloud(world, data.atlas?.sunFilter ? cosine.greaterThan(0).select(sun, 0) : sun))
    if (data.share) {
      const shadow = controls.shadow
      const daylight = vec3(1).sub(shadow).mul(shade)
      data.share.assign(daylight.div(shadow.add(daylight).max(vec3(0.000001))))
    }
    return paintedLight(paint, lamps, shade, controls)
  })()
}
