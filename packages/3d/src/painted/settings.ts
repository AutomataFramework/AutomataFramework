import type { LookSettings } from '../appearance/types.ts'
import { paintDefaults } from '../appearance/later/vertex.ts'

export function paintFrame(look?: LookSettings) {
  const enabled = look?.lighting === 'painted'
  const controls = look?.painted
  const {
    base = paintDefaults.base,
    shadow = paintDefaults.shadow,
    lampGain = paintDefaults.lampGain,
    lampFalloff = paintDefaults.lampFalloff,
    vertexLamps = true,
  } = controls ?? {}
  const values = enabled ? new Float32Array([...base, lampGain, ...shadow, lampFalloff]) : undefined
  return (supported: readonly string[], features: string[], stream: boolean) => {
    if (features.includes('UNLIT')) return
    if (
      supported.includes('VERTEX_LAMPS') &&
      (enabled ? vertexLamps : controls?.vertexLamps && supported.includes('PAINTED_LIGHT'))
    )
      features.push('VERTEX_LAMPS')
    if (!values || !supported.includes('PAINTED')) return
    features.push('PAINTED')
    if (stream && supported.includes('PAINTED_LIGHT') && !features.includes('PAINTED_LIGHT'))
      features.push('PAINTED_LIGHT')
    return values
  }
}
