import type { SoundPlan } from './plan.ts'

type Playback = {
  at: number
  end?: number | undefined
  volume: number
  pan?: number | undefined
  loop: boolean
  output(bus: string | undefined): AudioNode
  started?(): void
  ended?(): void
}

/** Schedule against the audio clock. Keep the next cycle queued before the current one ends. */
export function scheduleSound(context: BaseAudioContext, plan: SoundPlan, play: Playback) {
  const { clips, overlap = 0 } = plan
  const start = plan.loopAt ?? (play.loop ? 0 : undefined)
  const last = clips.at(-1)!
  const period = start === undefined ? 0 : last.at + last.duration - clips[start]!.at - overlap
  const active = new Set<AudioBufferSourceNode>()
  let stopped = false
  const offline =
    'length' in context
      ? Math.min((context as OfflineAudioContext).length / context.sampleRate, play.end ?? Infinity)
      : undefined

  function schedule(index: number, cycle: number) {
    const clip = clips[index]!
    const at = play.at + clip.at + cycle * period
    if (play.end !== undefined && at >= play.end) return
    const end = at + clip.duration
    const node = context.createBufferSource()
    node.buffer = clip.buffer
    node.playbackRate.value = clip.rate
    const gain = context.createGain()
    const level = play.volume * clip.gain
    const fade = cycle && index === start ? overlap : clip.fadeIn
    gain.gain.setValueAtTime(fade ? 0 : level, at)
    if (fade) gain.gain.linearRampToValueAtTime(level, at + fade)
    if (clip.fadeOut) {
      gain.gain.setValueAtTime(level, end - clip.fadeOut)
      gain.gain.linearRampToValueAtTime(0, end)
    }
    node.connect(gain)
    const output = play.output(clip.bus)
    if (play.pan !== undefined && context.createStereoPanner) {
      const panner = context.createStereoPanner()
      panner.pan.value = play.pan
      gain.connect(panner).connect(output)
    } else gain.connect(output)
    active.add(node)
    node.addEventListener('ended', () => {
      active.delete(node)
      if (!stopped && offline === undefined && start !== undefined && index >= start) schedule(index, cycle + 2)
      if (!active.size) play.ended?.()
    })
    node.start(at)
    if (play.end !== undefined && end > play.end) node.stop(play.end)
    play.started?.()
  }
  for (let index = 0; index < clips.length; index++) {
    schedule(index, 0)
    if (start === undefined || index < start || period <= 0) continue
    const cycles = offline === undefined ? 2 : Math.ceil((offline - play.at - clips[index]!.at) / period)
    for (let cycle = 1; cycle < cycles; cycle++) schedule(index, cycle)
  }
  return {
    stop() {
      stopped = true
      for (const node of active) node.stop()
    },
  }
}
