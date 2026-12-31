// The light, the sky and the settings the stock look needs before it can show something this big.
import type { Renderer, SimulationView } from '@automataframework/core'
import { render } from '@automataframework/3d'

const ready = new WeakSet<object>()
/** The stock look is made for rooms: shadows reach 8 metres. */
export function setStage(_: SimulationView, renderer: Renderer) {
  const stage = renderer.shared(render)
  if (ready.has(stage)) return
  ready.add(stage)
  const passes = structuredClone(stage.look().passes)
  for (const [level, settings] of Object.entries(passes)) {
    settings.shadowReach = level === 'low' ? 44 : 34
    if (level !== 'low') settings.sky = 'scattering'
    // Screen shading turns crossed leaf cards solid black.
    settings.ambientOcclusion = 'off'
    // Blending frames leaves specks of the hero in the cut-out leaves she has just passed.
    settings.antiAliasing = 'fast'
  }
  stage.setLook({ passes, atmosphere: 'kiln-morning' })
}
