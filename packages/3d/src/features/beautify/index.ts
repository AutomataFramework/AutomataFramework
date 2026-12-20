import type { EffectSettings3D } from '../effect-settings/settings.ts'
import { retroLight3D } from '../retro-light/index.ts'
import { setLighting3D } from '../draw/draw.ts'

export function beautify3D({
  settings,
  lighting = { areas: [], lamps: [] },
}: {
  settings: EffectSettings3D
  lighting?: Parameters<typeof retroLight3D>[0]
  level?: string
  levelChange?: { from: string; ticks: number }
  tick: number
}) {
  setLighting3D((position3D, figure, material, frame) => {
    const light = retroLight3D(
      lighting,
      position3D,
      {
        mode: 'retro',
        level: frame.ambient,
        direction3D: frame.sunDirection3D,
        sun: 1,
        tint: { red: 1, green: 1, blue: 1 },
      },
      figure,
    )
    const finish = material && Object.hasOwn(settings.materials, material) ? settings.materials[material] : undefined
    const { red, green, blue } = light.tint
    return {
      ambient: light.level,
      sunDirection3D: light.direction3D,
      sun: light.sun,
      glow: finish?.glow ?? 0,
      tint: [red * (finish?.color.red ?? 1), green * (finish?.color.green ?? 1), blue * (finish?.color.blue ?? 1)],
    }
  })
}
