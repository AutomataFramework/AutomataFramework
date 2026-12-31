import type { RetroSettings } from './settings.ts'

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
