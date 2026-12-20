import { motionLevel } from '@automataframework/core'
import { areaAt3D } from '../light-areas/areas.ts'
import { lampsFor3D, lampValues3D } from '../modern-light/index.ts'
import { effectQuality3D, type EffectSettings3D } from '../effect-settings/settings.ts'
import { retroLight3D } from '../retro-light/index.ts'
import { setLighting3D } from '../draw/draw.ts'

export function beautify3D({
  settings,
  tick,
  lighting = { areas: [], lamps: [] },
}: {
  settings: EffectSettings3D
  lighting?: Parameters<typeof retroLight3D>[0]
  level?: string
  levelChange?: { from: string; ticks: number }
  tick: number
}) {
  const motion = motionLevel()
  setLighting3D((position3D, figure, material, frame, quality, reach) => {
    const area = areaAt3D(lighting, position3D)
    const finish = material && Object.hasOwn(settings.materials, material) ? settings.materials[material] : undefined
    if (area?.lighting.mode === 'modern') {
      const { ambient, sun, sunColor, direction3D } = area.lighting
      const { lamps, shine } = effectQuality3D[quality]
      const color = finish?.color
      return {
        ambient,
        sunDirection3D: direction3D,
        sun,
        glow: finish?.glow ?? 0,
        tint: [color?.red ?? 1, color?.green ?? 1, color?.blue ?? 1],
        modern: {
          sunlight: [sunColor.red, sunColor.green, sunColor.blue],
          shine: shine ? (finish?.shine ?? 0) : 0,
          lamps: lampValues3D(lampsFor3D(lighting, area, position3D, reach, lamps), tick, motion),
        },
      }
    }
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
