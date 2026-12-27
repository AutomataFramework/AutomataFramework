import { inspecting } from '../preview-ports/enabled.ts'
import { follow, levelsAt } from '../audio-sources/observation.ts'
import type { SoundPlan } from '../audio-sources/plan.ts'
import { change, clipOptions, type Interactive, type Part } from '../audio-sources/timing.ts'
import type { TrackOptions } from '../requests/queue.ts'
import type { createSoundMixer } from '../audio-sources/mixer.ts'
import { createDirector, fadeLevel, type Order } from './director.ts'

type Mixer = ReturnType<typeof createSoundMixer>
type Copy = { stop(at?: number): void }
type Voice = { origin: number; envelopes: GainNode[]; layers: GainNode[]; levels: number[]; copies: Copy[] }
type Output = {
  track?: boolean
  bus?: string | undefined
  pan?: number | undefined
  volume?: number
  speed?: number | undefined
}
const fadeSteps = 24

function ramp(gain: AudioParam, order: Extract<Order, { fade: string }>) {
  if (inspecting) {
    const before = levelsAt.get(gain)?.(order.at) ?? gain.value
    levelsAt.set(gain, (now) =>
      now < order.at
        ? before
        : now >= order.until
          ? order.to
          : fadeLevel(order.from, order.to, (now - order.at) / (order.until - order.at)),
    )
  }
  gain.cancelScheduledValues(order.at)
  if (order.until === order.at) {
    gain.setValueAtTime(order.to, order.at)
    return
  }
  gain.setValueAtTime(order.from, order.at)
  for (let step = 1; step <= fadeSteps; step++) {
    const progress = step / fadeSteps
    gain.linearRampToValueAtTime(
      fadeLevel(order.from, order.to, progress),
      order.at + (order.until - order.at) * progress,
    )
  }
}

function levels(voice: Voice, options: TrackOptions, now: number) {
  options.layers?.forEach(({ gain }, index) => {
    if (voice.levels[index] === gain) return
    voice.layers[index]?.gain.setValueAtTime(gain, now)
    if (inspecting && voice.layers[index]) levelsAt.set(voice.layers[index].gain, () => gain)
    voice.levels[index] = gain
  })
}

/**
 * Creates a player for tracks routed through a mixer.
 * @param context - Audio scheduling context.
 * @param mixer - Mixer receiving the tracks.
 * @param started - Callback when playback starts.
 */
export function createTrackPlayer(context: BaseAudioContext, mixer: Mixer, started?: () => void) {
  const lengths = new Map<string, number>()
  let director = createDirector((id) => lengths.get(id) ?? 0)
  let voices = new Map<string, Voice>()
  let current: Part | undefined
  let pending:
    | {
        part: Part
        at: number
        commit(): void
        update(options: TrackOptions, now: number): void
        cancel(now: number): void
      }
    | undefined

  function retire(voice: Voice, at: number) {
    for (const copy of voice.copies) copy.stop(at)
  }
  function apply(orders: Order[], now: number) {
    for (const order of orders) {
      if ('stop' in order) {
        retire(voices.get(order.stop)!, now)
        voices.delete(order.stop)
      } else if ('fade' in order) for (const envelope of voices.get(order.fade)!.envelopes) ramp(envelope.gain, order)
    }
  }
  function settle(now: number) {
    if (pending && now >= pending.at) {
      pending.commit()
      pending = undefined
    }
    if (!pending) apply(director.settle(now), now)
  }
  function startVoice(
    plans: SoundPlan[],
    output: Output,
    { at, offset }: Extract<Order, { start: string }>,
    layered: boolean,
  ): Voice {
    const envelopes = plans.map((plan) => {
      const envelope = context.createGain()
      const bus = plan.clips[0]!.bus
      const route = output.track ? (bus ?? output.bus) : (output.bus ?? bus)
      const outputNode = mixer.output(route ?? 'effects')
      envelope.connect(outputNode)
      if (inspecting) follow(envelope, outputNode)
      return envelope
    })
    const layers = layered ? envelopes.map(() => context.createGain()) : envelopes
    const copies = plans.map((plan, index) => {
      const layer = layers[index]!
      if (layered) {
        layer.connect(envelopes[index]!)
        if (inspecting) follow(layer, envelopes[index]!)
      }
      const playback = { at, offset, loop: true, volume: output.volume ?? 1, pan: output.pan, started }
      return mixer.schedule(plan, { ...playback, output: () => layer })
    })
    return { origin: at - offset, envelopes, layers, copies, levels: [] }
  }
  function play(id: string, options: TrackOptions, tick: number, now: number, output: Output) {
    settle(now)
    if (pending?.part.id === id) {
      pending.update(options, now)
      return
    }
    if (current?.id === id) {
      pending?.cancel(now)
      pending = undefined
      levels(voices.get(id)!, options, now)
      return
    }
    const transition = change(current, id, options, now)
    const { at, stinger } = transition
    const parts = options.layers ?? [{ sound: id, gain: 1 }]
    if (!parts.length) return
    const plans = parts.map((layer) => mixer.plan(layer.sound, tick, output.speed, output.track))
    if (!plans.every((plan) => plan !== undefined)) return
    pending?.cancel(now)
    pending = undefined
    const next = director.preview()
    const group = new Map(voices)
    const removed: Voice[] = []
    const added: Voice[] = []
    const duration = Math.max(...plans.map((plan) => plan.duration - (plan.overlap ?? 0)))
    lengths.set(id, duration)
    for (const order of next.play(id, transition.options, at)) {
      if ('start' in order) {
        const voice = startVoice(plans, output, order, !!options.layers)
        group.set(id, voice)
        added.push(voice)
      } else if ('fade' in order) for (const envelope of group.get(order.fade)!.envelopes) ramp(envelope.gain, order)
      else {
        const voice = group.get(order.stop)!
        for (const envelope of voice.envelopes) envelope.gain.cancelScheduledValues(at).setValueAtTime(0, at)
        removed.push(voice)
        group.delete(order.stop)
      }
    }
    const target = group.get(id)!
    const update = (request: TrackOptions, time: number) => levels(target, request, time)
    update(options, now)
    const cue = stinger && mixer.plan(stinger, tick)
    const accent =
      cue &&
      mixer.schedule(
        { clips: cue.clips, duration: cue.duration },
        {
          at,
          volume: output.volume ?? 1,
          pan: output.pan,
          loop: false,
          output: (bus) => mixer.output(bus ?? output.bus ?? 'effects'),
          started,
        },
      )
    const part = { id, origin: target.origin, duration }
    const commit = () => {
      removed.forEach((voice) => retire(voice, at))
      director = next
      voices = group
      current = part
    }
    if (at === now) commit()
    else
      pending = {
        at,
        part,
        commit,
        update,
        cancel(time) {
          added.forEach((voice) => retire(voice, time))
          if (accent) accent.stop(time)
          apply(director.ramps(time), time)
        },
      }
  }
  return {
    play,
    interactive(score: Interactive, clipId: string | undefined, tick: number, now: number, output: Output) {
      if (current && !clipId) return
      const clip = score.clips.find((row) => row.id === (clipId ?? score.start))
      if (!clip) return
      play(clip.id, clipOptions(score, clip.sound, !current), tick, now, output)
    },
    settle,
    levels(now: number) {
      settle(now)
      return director.levels(now)
    },
    stop(now: number) {
      settle(now)
      pending?.cancel(now)
      pending = undefined
      current = undefined
      apply(director.stop(now), now)
    },
    dispose() {
      const now = context.currentTime
      pending?.cancel(now)
      for (const voice of voices.values()) retire(voice, now)
    },
  }
}
