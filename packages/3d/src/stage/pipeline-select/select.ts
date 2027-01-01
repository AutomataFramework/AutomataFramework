import type { QualityLevel } from '@automataframework/core'
import { floatTargets } from '../../appearance/later/passes.ts'
import { definitionOf, type LookDefinition, type LookState } from '../../look-definition/definition.ts'
import { puddleClock } from '../../look/weather/clock.ts'
import { motionPreference, adaptLook3D, type Appearance, type FrameLook3D } from '../../look/adapter.ts'
import {
  lookSettings,
  lookPresets,
  type LookSettings,
  type LookChanges,
  type LookPreset,
} from '../../look/appearance-settings.ts'

function supports(look: LookDefinition, lighting: LookSettings['lighting']) {
  return definitionOf(look)?.lightings.includes(lighting) ?? look.lighting === lighting
}

export function selectLook3D(
  looks: readonly LookDefinition[],
  states: Map<LookDefinition, LookState>,
  initial: string | LookSettings | undefined,
  files?: Appearance,
  gpu?: Parameters<LookDefinition['fit']>[0],
  supplied = looks,
) {
  const candidates = supplied.length ? supplied : looks
  let selected = looks[0]!
  let settings = selected.start
  let configured = false
  let weather: { id: string; strength: number } | undefined
  let level: QualityLevel = 'medium',
    lessMotion = false
  let adapted: FrameLook3D | undefined
  const clock = puddleClock()
  const warned = new Set<string>()
  function fit(passes: LookSettings['passes'][QualityLevel], look = selected, source = settings) {
    if (!gpu) return { passes, lowered: [] }
    const record = definitionOf(look)
    return record?.lightings.includes(source.lighting)
      ? record.fit(gpu, passes, source.lighting)
      : look.fit(gpu, passes)
  }
  let fitted: ReturnType<typeof motionPreference>
  function lowered() {
    if (supports(selected, settings.lighting)) return fitted.lowered
    const from = settings.lighting
    const preset = from === 'physical' ? 'modern' : from === 'retro' ? 'vintage' : undefined
    const suggestion = preset ? ' Add createLook(' + preset + ') to looks.' : ''
    const reason = 'No look of this game draws the ' + from + ' light.' + suggestion
    return [{ pass: 'lighting', from, to: selected.lighting, reason }, ...fitted.lowered]
  }
  function frameFor(look: LookDefinition, source: LookSettings, tier: QualityLevel, budget: typeof fitted.passes) {
    const lighting = supports(look, source.lighting) ? source.lighting : look.lighting
    const passes = { ...source.passes, [tier]: budget }
    return adaptLook3D(
      { ...source, lighting, passes },
      tier,
      lessMotion,
      files,
      look === selected ? weather : undefined,
      clock,
    )
  }
  function configure() {
    fitted = motionPreference(fit(settings.passes[level]), lessMotion)
    if (
      !supports(selected, settings.lighting) &&
      (import.meta as { env?: { DEV?: boolean } }).env?.DEV &&
      !warned.has(settings.lighting)
    ) {
      warned.add(settings.lighting)
      console.warn(lowered()[0]!.reason)
    }
    const state = states.get(selected)
    adapted = undefined
    if (!state?.configure) return
    adapted = frameFor(selected, settings, level, fitted.passes)
    if (gpu && adapted.air.environment && !floatTargets(gpu))
      fitted = {
        ...fitted,
        lowered: [
          ...fitted.lowered,
          { pass: 'environment', from: 'rgba16float', to: 'rgba8unorm', reason: 'environment lowered' },
        ],
      }
    state.configure(adapted)
  }
  function setLook3D(change: string | LookChanges) {
    let next = selected
    let value: LookSettings
    if (typeof change === 'string') {
      const file = files?.looks.get(change)
      const definition = looks.find((item) => item.name === change)
      if (file) {
        value = lookSettings(file)
        next = definition ?? next
      } else if (definition) {
        next = definition
        value = definition.start
      } else if (Object.hasOwn(lookPresets, change)) value = lookSettings(change as LookPreset)
      else
        throw Error(
          'automata.json asks for the look "' +
            change +
            '", but the game did not hand it in. Pass it to module3D({ looks: [...] }).',
        )
      // Switching a preset preserves the player's texture choices. An explicit look file supplies its own.
      const preset = Object.hasOwn(lookPresets, change)
      if (!file && preset && configured)
        value = { ...value, textures: settings.textures, textureFilter: settings.textureFilter }
      configured = !!file || preset
    } else {
      value = lookSettings(settings, change)
      configured = true
    }
    if (!supports(next, value.lighting))
      next = candidates.find((item) => supports(item, value.lighting)) ?? candidates[0]!
    if (value.atmosphere !== settings.atmosphere) weather = undefined
    settings = value
    selected = next
    configure()
  }
  setLook3D(initial ?? selected.name)
  return {
    lowered,
    passes: () => fitted.passes,
    quality: () => level,
    wind: () => adaptLook3D(settings, level, lessMotion, files, weather).air.wind,
    qualities() {
      const tiers = (settings.lighting === 'physical' ? lookPresets.modern : settings).passes
      return (Object.keys(tiers) as QualityLevel[]).filter((tier) => !fit(tiers[tier]).lowered.length)
    },
    current: () => selected.name,
    frameLook: () => adapted,
    lessMotion: () => lessMotion,
    selected: () => selected,
    forView(name: string | undefined, quality: QualityLevel, filters: LookSettings['filters']) {
      const look = name === undefined ? selected : looks.find((entry) => entry.name === name)
      if (!look) throw Error('Unknown second view look "' + name + '".')
      const source = look === selected ? settings : look.start
      const passes = source.passes[quality]
      const result = motionPreference(fit(passes, look, source), lessMotion)
      const frame = frameFor(look, source, quality, result.passes)
      return {
        frameLook: () => frame,
        selected: () => look,
        state: () => states.get(look),
        passes: () => result.passes,
        lowered: () => result.lowered,
        look3D: () => ({ ...source, filters }),
        quality: () => quality,
      }
    },
    state: () => states.get(selected),
    look3D: () => settings,
    setLook3D,
    clock,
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
