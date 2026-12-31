import * as core from '@automataframework/core'
import { defaultThresholds, type PlaytestPlace, type PlaytestProbe, type PlaytestSnapshot } from './probe.ts'

export type BeatChannel =
  'sound' | 'shake' | 'flash' | 'kick' | 'rumble' | 'hit' | 'death' | 'sign' | 'tip' | 'line' | 'popup' | 'buzz'
export type Beat = {
  tick: number
  channel: BeatChannel
  id?: string
  strength?: number
  position2D?: core.Vector2D
  position3D?: core.Vector3D
  feelEvent?: string
}
export type Frame = {
  tick: number
  inputs: core.Inputs
  beats: readonly Beat[]
  changes: number
  outcome: 'win' | 'lose' | null
  progress: number
  vitality: number
  reward: number
  place?: PlaytestPlace
}
export type Incident = { tick: number; kind: 'death' | 'hit' | 'loss'; player: number; place?: PlaytestPlace }

export function drainBeats(host: core.SimulationHost): Beat[] {
  const simulation = core.simulationOf(host)
  if (!simulation) return []
  const tick = simulation.state.tick
  const beats: Beat[] = []
  for (const item of core.takeFeedback(simulation)) {
    const channel = item.type
    if (channel === 'hud' || channel === 'screen' || channel === 'fade') continue
    const beat: Beat = { tick, channel }
    if ('strength' in item) beat.strength = item.strength
    if ('words' in item) beat.id = item.type === 'tip' ? item.id : item.words
    if (item.type === 'hit') {
      if (item.defeat) beat.id = 'defeat'
      if (item.position2D) beat.position2D = item.position2D
      if (item.position3D) beat.position3D = item.position3D
    }
    if (item.type === 'flash' && item.from2D) beat.position2D = item.from2D
    beats.push(beat)
  }
  for (const sound of core.takeSounds(simulation)) {
    const beat: Beat = { tick, channel: 'sound' }
    if (sound.id) {
      beat.id = sound.id
      const rows = core
        .contentIds(simulation, core.feel)
        .flatMap((id) => simulation.content(core.feel, id).entries)
        .filter((row) => row.sound?.id === sound.id)
      if (rows.length === 1) beat.feelEvent = rows[0]!.event
    }
    if (!('track' in sound)) {
      const { position2D, position3D, volume } = sound.options
      if (position2D) beat.position2D = position2D
      if (position3D) beat.position3D = position3D
      if (volume !== undefined) beat.strength = volume
    }
    beats.push(beat)
  }
  for (const strength of core.takeBuzzes(simulation)) beats.push({ tick, channel: 'buzz', strength })
  for (const id of core.takePopups(simulation)) beats.push({ tick, channel: 'popup', id })
  return structuredClone(beats)
}

function changed(before: unknown, after: unknown): number {
  if (before === after) return 0
  const left = before && typeof before === 'object' ? before : undefined
  const right = after && typeof after === 'object' ? after : undefined
  if (left || right) {
    let count = 0
    for (const key of new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})]))
      count += changed(left && Reflect.get(left, key), right && Reflect.get(right, key))
    return count
  }
  if (typeof before === 'number' && typeof after === 'number' && !(Number.isInteger(before) && Number.isInteger(after)))
    return 0
  return Number(
    [before, after].some((value) => Number.isInteger(value) || typeof value === 'string' || typeof value === 'boolean'),
  )
}

export function observe<GameState>(
  host: core.SimulationHost,
  probe: PlaytestProbe<GameState>,
  before: PlaytestSnapshot<GameState>,
  after: PlaytestSnapshot<GameState>,
  inputs: core.Inputs,
  previous?: Frame,
  player = 0,
) {
  const { tick, outcome } = after
  const beats = drainBeats(host)
  const changes = changed(before.game, after.game) + changed(before.shared, after.shared)
  const place = probe.place?.(after, player)
  const location = place ? { place } : {}
  const incidents: Incident[] = []
  const incident = (kind: Incident['kind']) => incidents.push({ tick, kind, player, ...location })
  const hitFlash = probe.thresholds?.hitFlash ?? defaultThresholds.hitFlash
  const vitalityDrop = probe.thresholds?.vitalityDrop ?? defaultThresholds.vitalityDrop
  for (const beat of beats) {
    if (beat.channel === 'death') incident('death')
    if ((beat.channel === 'hit' && beat.id === 'defeat') || (beat.channel === 'flash' && beat.strength! >= hitFlash))
      incident('hit')
  }
  const prior = previous?.vitality ?? probe.vitality?.(before, player) ?? 1
  const vitality = probe.vitality?.(after, player) ?? Math.max(0, prior - incidents.length * 0.34)
  if (!incidents.length && prior - vitality >= vitalityDrop) incident('hit')
  if (outcome === 'lose' && before.outcome !== outcome) incident('loss')
  const progress = probe.progress?.(after, player) ?? Number(outcome === 'win')
  const reward = probe.reward?.(after, player) ?? (previous?.reward ?? 0) + changes
  const frame: Frame = { tick, inputs, beats, changes, outcome, vitality, progress, reward, ...location }
  return { frame, incidents }
}
