import type { Location } from '../../audio-sources/observation.ts'
import type { Place } from '../../view/stage.ts'
import { soundPort, transmission } from '../../sound-port/occlusion.ts'

type Voice = {
  output: AudioNode
  sound: Place | undefined
  listener: Place | undefined
  factor: number
  stage?: { filter: BiquadFilterNode; volume: GainNode }
}

// Insert the wall before the existing envelope so fades and distance automation stay independent.
function update(context: BaseAudioContext, node: AudioBufferSourceNode, voice: Voice, factor: number) {
  if (voice.factor === factor) return
  voice.factor = factor
  if (factor === 1) {
    node.disconnect()
    voice.stage!.filter.disconnect()
    voice.stage!.volume.disconnect()
    delete voice.stage
    node.connect(voice.output)
    return
  }
  if (!voice.stage) {
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    const volume = context.createGain()
    node.disconnect()
    node.connect(filter).connect(volume).connect(voice.output)
    voice.stage = { filter, volume }
  }
  const { filter, volume } = voice.stage
  volume.gain.setValueAtTime(factor, context.currentTime)
  filter.frequency.setValueAtTime((context.sampleRate / 2) * factor * factor, context.currentTime)
}

export function wallEffects(context: BaseAudioContext) {
  const live = new Map<AudioBufferSourceNode, Voice>()
  let port: ReturnType<typeof soundPort>
  let current: Location | undefined
  let ear: Place | undefined

  function apply(node: AudioBufferSourceNode, voice: Voice) {
    update(context, node, voice, transmission(port, ear ?? voice.listener, voice.sound))
  }
  function refresh() {
    for (const [node, voice] of live) apply(node, voice)
  }
  function release(node: AudioBufferSourceNode) {
    const stage = live.get(node)?.stage
    stage?.filter.disconnect()
    stage?.volume.disconnect()
    live.delete(node)
  }
  function place(node: AudioBufferSourceNode, output: AudioNode, location = current) {
    if (!location) return
    const { options, listener2D, listener3D } = location
    const sound = options.position3D ?? options.position2D
    const listener = options.position3D ? listener3D?.position3D : listener2D?.position2D
    let voice = live.get(node)
    if (voice) {
      voice.sound = sound
      voice.listener = listener
    } else {
      if (!sound) return
      voice = { output, sound, listener, factor: 1 }
      live.set(node, voice)
      node.addEventListener('ended', () => release(node))
    }
    apply(node, voice)
  }
  return {
    location: () => current,
    locate(location: Location | undefined) {
      current = location
    },
    place,
    // Capture the request now, including for playlist cycles scheduled after play() returns.
    scheduled() {
      const location = current
      if (location) return (node: AudioBufferSourceNode, output: AudioNode) => place(node, output, location)
    },
    attach(plan: object | undefined, listener2D: Location['listener2D'], listener3D: Location['listener3D']) {
      const next = soundPort(plan)
      if (next !== port) {
        port?.listeners.delete(refresh)
        port = next
        port?.listeners.add(refresh)
      }
      for (const [node, voice] of live) {
        const position = voice.sound && 'z' in voice.sound ? listener3D?.position3D : listener2D?.position2D
        if (position) voice.listener = position
        if (port?.read || voice.stage) apply(node, voice)
      }
    },
    moveEar(position: Place | undefined) {
      ear = position
      refresh()
    },
    factor: (node: AudioBufferSourceNode) => live.get(node)?.factor ?? 1,
    dispose() {
      port?.listeners.delete(refresh)
      for (const node of live.keys()) release(node)
    },
  }
}
