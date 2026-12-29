import type { LookPort, QualityLevel } from '@automataframework/core'
import type { QualityTier } from '../../draw/list.ts'
import type { LookChanges } from '../../look/appearance-settings.ts'
import type { LookDefinition, LoweredPass } from '../../look-definition/definition.ts'
import type { selectLook3D } from '../pipeline-select/select.ts'

type LookStage = {
  look(name: string): void
  setLook(name: string): void
  setLook3D(change: string | LookChanges): void
  quality(level: QualityTier): void
}

export function stageLook(
  stage: LookStage,
  available: readonly LookDefinition[],
  pipelines: ReturnType<typeof selectLook3D>,
  drawing: { quality: QualityTier },
  lowered: () => readonly LoweredPass[],
  sync: () => void,
  refit: () => void,
) {
  let ultra = false
  const activeLevel = (): QualityLevel =>
    ultra ? 'ultra' : drawing.quality === 1 ? 'low' : drawing.quality === 2 ? 'medium' : 'high'
  function refreshLevel(change: () => void) {
    const before = pipelines.pixelRatio(activeLevel())
    change()
    sync()
    if (before !== pipelines.pixelRatio(activeLevel())) refit()
  }
  const controls = {
    looks: {
      names: () => [...new Set(available.map((entry) => entry.name))],
      current: pipelines.current,
      choose: (name) => {
        if (name !== pipelines.current()) stage.look(name)
      },
      qualities: pipelines.qualities,
      lowered: () => lowered().map((entry) => Object.assign({ setting: entry.pass }, entry)),
      setQuality: (level) => {
        stage.quality(level === 'low' ? 1 : level === 'medium' ? 2 : 3)
        if (level === 'ultra')
          refreshLevel(() => {
            ultra = true
          })
      },
    } satisfies LookPort,
    look(name?: string) {
      if (name !== undefined) stage.setLook(name)
      return pipelines.look3D()
    },
    setWeather(id: string, strength = 1, grown?: number) {
      pipelines.clock.reset(grown)
      pipelines.setWeather(id, strength)
    },
    setLook(change: string | LookChanges) {
      stage.setLook3D(change)
    },
    look3D: pipelines.look3D,
    setLook3D(change: string | LookChanges) {
      const wasGrid = pipelines.current() === 'automata'
      const before = pipelines.look3D()
      pipelines.setLook3D(change)
      sync()
      const after = pipelines.look3D()
      if (
        wasGrid !== (pipelines.current() === 'automata') ||
        before.gridLines !== after.gridLines ||
        before.passes[activeLevel()].pixelRatio !== after.passes[activeLevel()].pixelRatio
      )
        refit()
    },
    quality(level: QualityTier) {
      refreshLevel(() => {
        ultra = false
        drawing.quality = level
      })
    },
    quality3D: () => drawing.quality,
  }
  return { activeLevel, controls }
}
