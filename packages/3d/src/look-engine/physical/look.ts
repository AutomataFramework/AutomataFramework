import type { TextureSource } from '../../index.ts'
import type { PhysicalSettings } from '../surface/settings.ts'

/** Configures the modern lighting and display pipeline. */
export type PhysicalLookOptions = Partial<
  Omit<
    PhysicalSettings,
    'resolutionScale' | 'shadowCascades' | 'textureFilter' | 'film' | 'passes' | 'gridLines' | 'splatSky' | 'areas'
  >
> & {
  film?: Pick<NonNullable<PhysicalSettings['film']>, 'time' | 'manualEV100'>
  palette?: Readonly<Record<string, TextureSource>>
}
