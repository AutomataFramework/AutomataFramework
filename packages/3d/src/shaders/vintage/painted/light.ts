import { attribute, vertexStage } from 'three/tsl'
import { illuminate, pointLights, unitDirection } from '../light/light.ts'
import type { Lighting, Scalar, Triple } from '../light/inputs.ts'

export const vertexFeatures = Object.freeze(['VERTEX_LAMPS', 'PAINTED_LIGHT'])

function paintedLight(stream: Triple) {
  return vertexStage(stream.div(128))
}

export function vertexLamps(rows: Lighting, point: Triple, axis: Triple) {
  return vertexStage(pointLights(rows, point, unitDirection(axis)))
}

type Settings = Lighting & { paint?: Triple }
export function vertexLighting(rows: Lighting, features: readonly string[], point: Triple, axis: Triple): Settings {
  if (!features.some((feature) => vertexFeatures.includes(feature))) return rows
  const settings: Settings = { ...rows }
  if (features.includes('VERTEX_LAMPS')) settings.lamps = vertexLamps(rows, point, axis)
  if (features.includes('PAINTED_LIGHT')) settings.paint = paintedLight(attribute<'vec3'>('paintedLight', 'vec3'))
  return settings
}

function applyVertexLight(lit: Triple, settings: Settings) {
  return settings.paint ? lit.mul(settings.paint) : lit
}

export function surfaceLight(data: Settings, world: Triple, normal: Triple, ambient: Triple, weight: Scalar) {
  return applyVertexLight(illuminate(data, world, normal, ambient, weight), data)
}
