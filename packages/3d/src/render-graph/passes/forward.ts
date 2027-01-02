import type { PassSettings } from '../../appearance/types.ts'

export function needsDestination({
  post,
  refraction,
  capsuleShadows,
  reflections,
  motionBlur,
  lightShafts,
}: PassSettings) {
  return (
    post === 'film' ||
    refraction ||
    capsuleShadows > 0 ||
    reflections === 'screen' ||
    motionBlur !== 'off' ||
    lightShafts === 'screen'
  )
}

// The MRT shader writes linear colour alongside normals and velocity, even on an eight-bit target.
export function linearForward(settings: PassSettings) {
  const { hdr, contactShadows, antiAliasing, ambientOcclusion } = settings
  return (
    settings.post === 'film' && (hdr || contactShadows > 0 || antiAliasing === 'temporal' || ambientOcclusion !== 'off')
  )
}

export function forwardOutputs(settings: PassSettings, extra: boolean) {
  const outputs = settings.globalLight === 'screen' ? ['albedo', 'owner'] : ['owner']
  if (settings.hdr || extra) outputs.unshift('velocity', 'normal')
  else if (settings.capsuleShadows || settings.ambientOcclusion !== 'off' || settings.reflections === 'screen')
    outputs.unshift('normal')
  if (!outputs.includes('velocity') && settings.motionBlur !== 'off') outputs.unshift('velocity')
  return outputs
}
