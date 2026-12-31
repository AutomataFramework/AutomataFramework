import type { TextureSource } from '../../index.ts'
import type { resolutionFeedback } from '../../film/tiers/scale.ts'
import type { PhysicalSettings } from '../../physical/materials/settings.ts'

/** Configures the modern lighting and display pipeline. */
export type PhysicalLookOptions = Partial<
  Omit<
    PhysicalSettings,
    'resolutionScale' | 'shadowCascades' | 'textureFilter' | 'film' | 'passes' | 'gridLines' | 'splatSky'
  >
> & {
  film?: Pick<NonNullable<PhysicalSettings['film']>, 'time' | 'manualEV100'>
  palette?: Readonly<Record<string, TextureSource>>
}
// The temporary public entry picks these controls from the original signature.
export declare function physicalState3D(): {
  update(changes: PhysicalLookOptions): Promise<void>
  frameTime: ReturnType<typeof resolutionFeedback>['frameTime']
}
