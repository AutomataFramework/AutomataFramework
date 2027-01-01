import { float, ivec2, screenUV, textureLoad, vec3, vec4 } from 'three/tsl'
import { gradeFilter, type ShaderSource } from '@automataframework/core/render'
import { frame } from '../../screen/slots.ts'
import { filmInput, filmRows, imageAt, pictures } from '../../shared/screen.ts'

export const cardComposite: ShaderSource = {
  name: 'modern late cards',
  features: ['HDR', 'BLOOM', 'METER', 'DEBAND'],
  parameters: [],
  inputs: [
    filmInput,
    ...pictures('image'),
    { name: 'glow', type: 'texture', feature: 'BLOOM' },
    { name: 'meter', type: 'texture', feature: 'METER' },
  ],
  build({ input, choice: { features } }) {
    const sample = (name: string) => imageAt(input, name).sample(screenUV).level(float(0))
    const layer = sample('image')
    const alpha = layer.a.oneMinus()
    if (!features.includes('HDR')) return { colour: vec4(layer.rgb, alpha) }
    const film = frame(input)
    const exposure = features.includes('METER')
      ? film.hasFixedExposure.greaterThan(0).select(1, textureLoad(imageAt(input, 'meter'), ivec2(0)).r)
      : float(1)
    const glow = features.includes('BLOOM') ? sample('glow').rgb.mul(film.bloomGain) : vec3(0)
    const tone = (rgb: typeof glow) =>
      gradeFilter.tone(filmRows(input), rgb.mul(exposure), screenUV, features.includes('DEBAND'))
    const colour = tone(layer.rgb.div(alpha.max(0.00001)).add(glow)).mul(alpha)
    // Outside the card only its halo contributes. A grade with lifted blacks must leave bare ink alone.
    const halo = features.includes('BLOOM')
      ? tone(glow)
          .sub(tone(vec3(0)))
          .max(0)
          .mul(layer.a)
      : vec3(0)
    return { colour: vec4(colour.add(halo), alpha) }
  },
}
