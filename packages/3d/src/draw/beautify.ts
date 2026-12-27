import type { Renderer } from '@automataframework/core'
import type { EffectSettings } from '../effects/settings.ts'
import { retroLight } from '../light/retro.ts'
import { setLighting3D } from './commands.ts'

/**
 * Applies visual effects and scene lighting to the renderer.
 * @param renderer - Renderer for the current view.
 */
export function beautify(
  renderer: Renderer,
  {
    settings,
    lighting = { areas: [], lamps: [] },
  }: {
    settings: EffectSettings
    lighting?: Parameters<typeof retroLight>[0]
    level?: string
    levelChange?: { from: string; ticks: number }
    tick: number
  },
) {
  setLighting3D(renderer, (position3D, figure, material, frame) => {
    const light = retroLight(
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
