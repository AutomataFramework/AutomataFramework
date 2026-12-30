import { clampToEdge } from '../../glb/constants.ts'

export { clampToEdge }

export function textureWrap(mode: number | undefined) {
  return mode === clampToEdge ? 'clamp' : 'repeat'
}
