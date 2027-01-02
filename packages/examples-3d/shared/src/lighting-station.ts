import type { Stage3D } from '@automataframework/3d'
import { tierFor, type Water } from '@automataframework/3d/look'

export function lightingStation(route: string | null, preview: URLSearchParams) {
  const active = route === 'lighting'
  const water: Water = { bounds: [2.655, 0.47, 4.105, 1.59], height: 0.2 }
  const sun = {
    direction3D: { x: -0.42, y: 0.68, z: -1 },
    colour: [1, 0.83, 0.62] as const,
    strength: 1,
    lux: 80000,
  }
  return {
    active,
    field: active ? 'lighting.bin' : 'light.bin',
    water: active ? water : undefined,
    scene: active ? 'lighting' : 'stage',
    bay: active ? 'lighting' : 'Bay',
    height: active ? 1.75 : 1.26,
    fieldOfView: active ? 48 : 36,
    look: active ? { sun } : {},
    tier(stage: Stage3D) {
      if (active) return (['low', 'medium', 'high'] as const)[stage.quality3D() - 1]!
      return tierFor(stage.quality3D(), stage.rendererName3D() === 'webgpu')
    },
    configure(passes: ReturnType<Stage3D['look']>['passes']) {
      if (!active) return
      for (const level of ['medium', 'high', 'ultra'] as const) {
        const cell = passes[level]
        cell.lightShafts = preview.get('shafts') === 'off' ? 'off' : 'screen'
        cell.lightCookies = cell.staticSunShadow = true
        cell.capsuleShadows = 8
        if (level === 'medium') continue
        cell.areaLights = 1
        cell.softShadows = true
        cell.reflections = 'planar'
        cell.views = 2
      }
    },
  }
}
