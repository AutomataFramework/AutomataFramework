import { lampSampler } from '../../spots/cookie.ts'
import { fogReader } from '../../shared/fog.ts'
import { shadowData, type ShadowData } from '../../shared/shadows/filter.ts'
import { int, ivec2, textureLoad, vec3 } from 'three/tsl'
import { cloudLight } from '../../shared/cloud.ts'
import type { radialLighting } from '../../shared/radial.ts'
import { retroLightLength } from './layout.ts'
import { retroLightSlots } from './slots.ts'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { rows, recordAt, type Scalar, type Triple } from '../../shared/records.ts'
export { rows, recordAt } from '../../shared/records.ts'
export type { Row, Rows, Pair, Triple, Scalar, Records } from '../../shared/records.ts'

export const drawInputs: readonly ShaderInput[] = [
  { name: 'draw', type: 'vec4', length: 24 },
  { name: 'lights', type: 'vec4', length: retroLightLength },
  { name: 'environment', type: 'texture' },
] as const
export const litInputs: readonly ShaderInput[] = [
  ...drawInputs,
  { name: 'shadow', type: 'depth' },
  { name: 'shadowLights', type: 'texture', feature: 'SHADOW_ATLAS' },
] as const
export function lightingInputs(context: ShaderContext | ShaderContext['input']) {
  const input = typeof context === 'function' ? context : context.input
  const flags = typeof context === 'function' ? [] : context.choice.features
  const atlas: ShadowData | undefined = flags.includes('SHADOW_ATLAS')
    ? shadowData(
        () => input('shadow'),
        flags.includes('ORTHOGRAPHIC'),
        flags,
        (index) =>
          textureLoad(input('shadowLights') as TextureNode, ivec2(typeof index === 'number' ? int(index) : index, 0)),
        typeof context === 'function' ? undefined : context,
      )
    : undefined
  return {
    atlas,
    pictures: lampSampler(input, flags),
    input,
    fog: typeof context === 'function' ? undefined : fogReader(context),
    sky: flags.includes('SCATTERING_SKY') ? (input('sky') as TextureNode) : undefined,
    linear: flags.includes('FILM_LINEAR'),
    share: flags.includes('SUN_SHARE') ? vec3(0).toVar() : undefined,
    cloud: typeof context === 'function' ? (_point: Triple, light: Scalar) => light : cloudLight(context),
    draw: rows(input, 'draw'),
    lights: retroLightSlots(rows(input, 'lights')),
    record: recordAt(input('environment') as TextureNode),
    shadow: flags.includes('NO_SHADOWS') ? undefined : (input('shadow') as TextureNode),
  }
}
type Radial = ReturnType<typeof radialLighting>
export type Lighting = ReturnType<typeof lightingInputs> & { lamps?: Triple; radial?: Radial }
