import type { PassSettings } from '../../appearance/types.ts'

// The MRT shader writes linear colour alongside normals and velocity, even on an eight-bit target.
export function linearForward(settings: PassSettings) {
  const { hdr, contactShadows, antiAliasing, ambientOcclusion } = settings
  return (
    settings.post === 'film' && (hdr || contactShadows > 0 || antiAliasing === 'temporal' || ambientOcclusion !== 'off')
  )
}
