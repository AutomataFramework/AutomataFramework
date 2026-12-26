import { srgbToLinear } from '@automataframework/core'

export function expected(look: string, index: number) {
  const distance = Math.hypot((index - 1) * 0.6, index === 0 ? 1.65 : 1.6)
  const vintage = look === 'vintage'
  const air = Math.exp(-0.15 * (vintage ? distance - 1.5 : distance))
  return [173, 46, 91].map((byte, channel) => {
    if (look === 'plain') return byte
    const base = vintage ? byte / 255 : srgbToLinear(byte / 255)
    const light = air * base + (1 - air) * [0.23, 0.12, 0.4][channel]!
    const tone = vintage ? light : Math.sqrt((light * (2.51 * light + 0.03)) / (light * (2.43 * light + 0.59) + 0.14))
    return Math.round(255 * tone)
  })
}
