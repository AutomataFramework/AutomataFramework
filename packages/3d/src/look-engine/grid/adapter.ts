import type { RetroSettings } from './settings.ts'

// The temporary public entry refers to this signature in its declaration.
export type Options = Partial<
  Omit<
    RetroSettings,
    | 'grade'
    | 'atmosphere'
    | 'edges'
    | 'textureFilter'
    | 'bloom'
    | 'lessMotion'
    | 'gridLines'
    | 'lightKey'
    | 'ditherFades'
  >
> & {
  palette?: RetroSettings['textures']
}
export declare function adapter3D(initial: Options): void
