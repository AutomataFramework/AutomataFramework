// The light, the sky and the settings the stock look needs before it can show something this big.
import type { Renderer, SimulationView } from '@automataframework/core'
import { render } from '@automataframework/3d'

const ready = new WeakSet<object>()
/** The stock look is made for rooms: shadows reach 8 metres and the sky is a plain blend of colours. */
export function setStage(_: SimulationView, renderer: Renderer) {
  const stage = renderer.shared(render)
  if (ready.has(stage)) return
  ready.add(stage)
  const passes = structuredClone(stage.look().passes)
  for (const [level, settings] of Object.entries(passes)) {
    settings.shadowReach = level === 'low' ? 60 : 26
    if (level !== 'low') settings.sky = 'scattering'
    // Screen shading turns crossed leaf cards solid black.
    settings.ambientOcclusion = 'off'
  }
  stage.setLook({ passes, atmosphere: 'canyon-day' })
}
