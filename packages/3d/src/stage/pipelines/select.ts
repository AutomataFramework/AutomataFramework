import type { QualityLevel } from '@automataframework/core'
import type { LookDefinition3D, LookState } from '../../look-definition/definition.ts'
import { adaptLook3D, type Appearance3D } from '../../look/adapter.ts'
import {
  lookSettings3D,
  lookPresets3D,
  type LookSettings3D,
  type LookChanges3D,
  type LookPreset3D,
} from '../../look/appearance-settings.ts'

export function selectLook3D(
  looks: readonly LookDefinition3D[],
  states: Map<LookDefinition3D, LookState>,
  initial: string | LookSettings3D | undefined,
  files?: Appearance3D,
  gpu?: Parameters<LookDefinition3D['fit']>[0],
  supplied = looks,
) {
  const candidates = supplied.length ? supplied : looks
  let selected = looks[0]!
  let settings = selected.start
  let configured = false
  let weather: { id: string; strength: number } | undefined
  let level: QualityLevel = 'medium',
    lessMotion = false
  let deband = false
  const warned = new Set<string>()
  function fit(passes: LookSettings3D['passes'][QualityLevel]) {
    return gpu ? selected.fit(gpu, passes) : { passes, lowered: [] }
  }
  let fitted: ReturnType<typeof fit>
  function lowered() {
    if (settings.lighting === selected.lighting) return fitted.lowered
    const from = settings.lighting
    const suggestion =
      from === 'physical' ? ' Add modernLook3D() to looks.' : from === 'retro' ? ' Add vintageLook3D() to looks.' : ''
    const reason = 'No look of this game draws the ' + from + ' light.' + suggestion
    return [{ pass: 'lighting', from, to: selected.lighting, reason }, ...fitted.lowered]
  }
  function configure() {
    fitted = fit(settings.passes[level])
    if (
      settings.lighting !== selected.lighting &&
      (import.meta as { env?: { DEV?: boolean } }).env?.DEV &&
      !warned.has(settings.lighting)
    ) {
      warned.add(settings.lighting)
      console.warn(lowered()[0]!.reason)
    }
    const state = states.get(selected)
    deband = false
    if (!state?.configure) return
    const frame = adaptLook3D(
      { ...settings, lighting: selected.lighting, passes: { ...settings.passes, [level]: fitted.passes } },
      level,
      lessMotion,
      files,
      weather,
    )
    deband = !!frame.grade.deband
    state.configure(frame)
  }
  function setLook3D(change: string | LookChanges3D) {
    let next = selected
    let value: LookSettings3D
    if (typeof change === 'string') {
      const file = files?.looks.get(change)
      const definition = looks.find((item) => item.name === change)
      if (file) value = lookSettings3D(file)
      else if (definition) {
        next = definition
        value = definition.start
      } else if (Object.hasOwn(lookPresets3D, change)) value = lookSettings3D(change as LookPreset3D)
      else
        throw Error(
          'automata.json asks for the look "' +
            change +
            '", but the game did not hand it in. Pass it to module3D({ looks: [...] }).',
        )
      // Switching a preset preserves the player's texture choices. An explicit look file supplies its own.
      const preset = Object.hasOwn(lookPresets3D, change)
      if (!file && preset && configured)
        value = { ...value, textures: settings.textures, textureFilter: settings.textureFilter }
      configured = !!file || preset
    } else {
      value = lookSettings3D(settings, change)
      configured = true
    }
    if (value.lighting !== next.lighting)
      next = candidates.find((item) => item.lighting === value.lighting) ?? candidates[0]!
    if (value.atmosphere !== settings.atmosphere) weather = undefined
    settings = value
    selected = next
    configure()
  }
  setLook3D(initial ?? selected.name)
  return {
    lowered,
    passes: () => fitted.passes,
    qualities: () =>
      (Object.keys(selected.start.passes) as QualityLevel[]).filter(
        (quality) => fit(selected.start.passes[quality]).lowered.length === 0,
      ),
    current: () => selected.name,
    deband: () => deband,
    selected: () => selected,
    state: () => states.get(selected),
    look3D: () => settings,
    setLook3D,
    setWeather(id: string, strength: number) {
      if (strength >= 1) {
        weather = undefined
        setLook3D({ atmosphere: id })
      } else {
        weather = strength > 0 ? { id, strength } : undefined
        configure()
      }
    },
    frame(quality: QualityLevel, motion: boolean) {
      if (level === quality && lessMotion === motion) return
      level = quality
      lessMotion = motion
      configure()
    },
    pixelRatio: (quality: QualityLevel) => settings.passes[quality].pixelRatio,
  }
}
