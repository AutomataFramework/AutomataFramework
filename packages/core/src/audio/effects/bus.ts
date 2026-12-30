import type { AudioBusEffect } from '../../audio-content/layout.ts'

export function busEffects(context: BaseAudioContext, buffer: (id: string) => AudioBuffer | undefined) {
  const nodes: AudioNode[] = []
  const impulses: (() => void)[] = []
  function own<NodeType extends AudioNode>(node: NodeType) {
    nodes.push(node)
    return node
  }
  function filter(input: AudioNode, type: BiquadFilterType, frequency: number, gain = 0) {
    const node = own(context.createBiquadFilter())
    node.type = type
    node.frequency.value = Math.min(context.sampleRate / 2, frequency)
    node.gain.value = gain
    return input.connect(node)
  }
  function reverb(input: AudioNode, effect: Extract<AudioBusEffect, { type: 'reverb' }>) {
    const dry = own(context.createGain())
    const wet = own(context.createGain())
    const mix = own(context.createGain())
    const convolver = own(context.createConvolver())
    input.connect(dry).connect(mix)
    input.connect(convolver).connect(wet).connect(mix)
    wet.gain.value = effect.wet
    impulses.push(() => {
      const impulse = buffer(effect.impulse) ?? null
      if (impulse === convolver.buffer) return
      convolver.buffer = impulse
      dry.gain.value = impulse ? 1 - effect.wet : 1
    })
    return mix
  }
  function smooth(input: AudioNode, seconds: number) {
    if (!seconds) return input
    const decay = Math.exp(-1 / (context.sampleRate * seconds))
    return input.connect(own(context.createIIRFilter([1 - decay], [1, -decay])))
  }
  function duck(input: AudioNode, trigger: AudioNode, effect: Extract<AudioBusEffect, { type: 'duck' }>) {
    const volume = own(context.createGain())
    const rectify = own(context.createWaveShaper())
    rectify.curve = new Float32Array([1, 0, 1])
    trigger.connect(rectify)
    // Follow the rectified signal on the audio clock, including during offline export.
    const limit = own(context.createWaveShaper())
    limit.curve = Float32Array.from(
      { length: 65 },
      (_, index) => -effect.amount * Math.min(1, Math.abs(index - 32) / 2),
    )
    smooth(rectify, effect.release).connect(limit)
    smooth(limit, effect.attack).connect(volume.gain)
    return input.connect(volume)
  }
  return {
    connect(input: AudioNode, effects: readonly AudioBusEffect[], output: (id: string) => AudioNode) {
      let node = input
      for (const effect of effects) {
        switch (effect.type) {
          case 'equaliser':
            node = filter(node, 'lowshelf', 250, effect.low)
            node = filter(node, 'peaking', 1000, effect.mid)
            node = filter(node, 'highshelf', 4000, effect.high)
            break
          case 'lowPass':
            node = filter(node, 'lowpass', effect.frequency)
            break
          case 'reverb':
            node = reverb(node, effect)
            break
          case 'duck':
            node = duck(node, output(effect.by), effect)
            break
        }
      }
      return node
    },
    refresh() {
      for (const update of impulses) update()
    },
    dispose() {
      for (const node of nodes) node.disconnect()
      nodes.length = impulses.length = 0
    },
  }
}
