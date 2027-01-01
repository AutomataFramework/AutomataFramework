import { field, kind, type ScreenFilter } from '@automataframework/core'
import { z } from 'zod'

const schema = z.strictObject({
  strength: field(z.number().min(0).max(1).default(0), { label: 'Strength', unit: 'share' }),
})

const suppressed = (name: string, lessMotion: boolean) => lessMotion && name === 'chromaticAberration'

// Omit neutral steps before a scene filter can change the resolution of the source image.
export function activeLens(name: string, settings: unknown, lessMotion: boolean) {
  if (name !== 'chromaticAberration' && name !== 'lensFlare') return true
  return !suppressed(name, lessMotion) && schema.parse(settings).strength > 0
}

export function lensFilter(name: 'chromaticAberration' | 'lensFlare', shader?: ScreenFilter['shader']): ScreenFilter {
  const display = name === 'chromaticAberration'
  return {
    name,
    space: display ? 'display' : 'scene',
    settings: kind({ name: name + 'Filter3D', format: 1, path: 'filters/' + name, schema }),
    async open() {
      const shaders = await import('../../shaders/screen/lens.ts')
      return lensFilter(name, shaders[name])
    },
    get shader() {
      if (!shader) throw Error('Open the ' + name + ' filter before rendering.')
      return shader
    },
    safe(settings, access) {
      return suppressed(name, access.lessMotion) ? { strength: 0 } : settings
    },
    uniforms(settings) {
      return new Float32Array([schema.parse(settings).strength])
    },
  }
}

/** Separates red and blue toward the display edges. Strength defaults to zero and stays zero under less motion. */
export function chromaticAberrationFilter(): ScreenFilter {
  return lensFilter('chromaticAberration')
}
