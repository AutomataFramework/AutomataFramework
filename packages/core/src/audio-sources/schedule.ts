import { inspecting } from '../preview-ports/enabled.ts'
import { setLoop } from './loop.ts'
import { follow, observe, stops } from './observation.ts'
import { connectPanner, type Pan } from './panning.ts'
import type { SoundPlan } from './plan.ts'

type Playback = {
  at: number
  end?: number | undefined
  offset?: number
  control?(gain: GainNode, clip: SoundPlan['clips'][number]): () => void
  volume: number
  pan?: Pan | undefined
  loop: boolean
  output(bus: string | undefined): AudioNode
  started?: (() => void) | undefined
  ended?(): void
}

/** Schedule against the audio clock. Keep the next cycle queued before the current one ends. */
export function scheduleSound(
  context: BaseAudioContext,
  plan: SoundPlan,
  play: Playback,
  place?: (node: AudioBufferSourceNode, output: AudioNode) => void,
) {
  const { clips, overlap = 0 } = plan
  const start = plan.loopAt ?? (play.loop ? 0 : undefined)
  const period = start === undefined ? 0 : plan.duration - clips[start]!.at - overlap
  const active = new Set<AudioBufferSourceNode>()
  let stopped = false
  const offline =
    'length' in context
      ? Math.min((context as OfflineAudioContext).length / context.sampleRate, play.end ?? Infinity)
      : undefined

  const outputs = clips.map((clip) => {
    const output = play.output(clip.bus)
    if (!clip.controls.length || !play.control) return { output }
    const gain = context.createGain()
    gain.connect(output)
    if (inspecting) follow(gain, output)
    return { output: gain, release: play.control(gain, clip) }
  })
  const listeners = inspecting ? outputs.map(({ output }, index) => observe(output, clips[index]!)) : undefined
  const release = () => outputs.forEach((item) => item.release?.())
  const nativeLoop =
    start === 0 &&
    !overlap &&
    (offline === undefined || plan.loopAt === undefined || !!play.offset) &&
    clips.every((clip) => clip.at === 0 && clip.duration === period)
  function schedule(index: number, cycle: number) {
    const clip = clips[index]!
    const at = play.at + clip.at + cycle * period
    if (play.end !== undefined && at >= play.end) return
    const end = at + clip.duration
    const node = context.createBufferSource()
    node.buffer = clip.buffer
    node.playbackRate.value = clip.rate
    const level = play.volume * clip.gain
    const fade = cycle > 0 && start !== undefined && clip.at === clips[start]!.at ? overlap : clip.fadeIn
    let input: AudioNode = node
    let gain: GainNode | undefined
    if (level !== 1 || fade || clip.fadeOut || (inspecting && play.pan !== undefined)) {
      gain = context.createGain()
      gain.gain.setValueAtTime(fade ? 0 : level, at)
      if (fade) gain.gain.linearRampToValueAtTime(level, at + fade)
      if (clip.fadeOut) {
        gain.gain.setValueAtTime(level, end - clip.fadeOut)
        gain.gain.linearRampToValueAtTime(0, end)
      }
      input = node.connect(gain)
    }
    const output = outputs[index]!.output
    const panner = connectPanner(context, input, output, play.pan)
    place?.(node, gain ?? panner ?? output)
    active.add(node)
    node.addEventListener('ended', () => {
      active.delete(node)
      panner?.disconnect()
      if (!stopped && !nativeLoop && offline === undefined && start !== undefined && index >= start)
        schedule(index, cycle + 2)
      if (!active.size) {
        release()
        play.ended?.()
      }
    })
    if (nativeLoop) setLoop(node, clip.loop)
    node.start(at, nativeLoop ? ((play.offset ?? 0) * clip.rate) % clip.buffer.duration : 0)
    if (play.end !== undefined && (nativeLoop || end > play.end)) node.stop(play.end)
    if (inspecting)
      listeners?.[index]?.({
        at,
        end: Math.min(play.end ?? Infinity, nativeLoop ? Infinity : end),
        node,
        level,
        gain,
        panner,
        fade,
        fadeOut: clip.fadeOut,
      })
    play.started?.()
  }
  for (let index = 0; index < clips.length; index++) {
    schedule(index, 0)
    if (nativeLoop || start === undefined || index < start || period <= 0) continue
    const cycles = offline === undefined ? 2 : Math.ceil((offline - play.at - clips[index]!.at) / period)
    for (let cycle = 1; cycle < cycles; cycle++) schedule(index, cycle)
  }
  return {
    stop(at?: number) {
      stopped = true
      release()
      for (const node of active) {
        node.stop(at)
        if (inspecting) stops.get(node)?.(at)
      }
    },
  }
}
