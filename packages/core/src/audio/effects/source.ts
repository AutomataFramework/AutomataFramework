import type { SoundFile } from '../../audio-content/sound.ts'
import { connectPanner, movePanner, type Pan } from '../../audio-sources/panning.ts'
import type { SoundOptions } from '../../requests/position.ts'
import { doppler } from './doppler.ts'
import type { placeSource } from './spatial.ts'

export function source(context: BaseAudioContext, buffer: AudioBuffer, volume: number, output: AudioNode, pan?: Pan) {
  const node = context.createBufferSource()
  node.buffer = buffer
  const gain = context.createGain()
  gain.gain.value = volume
  node.connect(gain)
  const panner = connectPanner(context, gain, output, pan)
  return { node, gain, panner, output, time: context.currentTime, distance: undefined as number | undefined }
}

export function setLoop(node: AudioBufferSourceNode, loop?: SoundFile['loop']) {
  node.loop = true
  if (loop && node.buffer && loop.end <= node.buffer.duration) {
    node.loopStart = loop.start
    node.loopEnd = loop.end
  }
}

export function updateLoop(
  context: BaseAudioContext,
  existing: ReturnType<typeof source>,
  options: SoundOptions,
  volume: number,
  { pan: panning = 0, distance, radialSpeed }: ReturnType<typeof placeSource>,
) {
  const now = context.currentTime
  existing.gain.gain.setTargetAtTime(volume, now, 0.05)
  if (existing.panner && 'pan' in existing.panner !== (typeof panning === 'number')) {
    existing.gain.disconnect()
    existing.panner.disconnect()
    existing.panner = connectPanner(context, existing.gain, existing.output, panning)
  } else if (existing.panner) movePanner(existing.panner, panning, now)
  const elapsed = now - existing.time
  const motion =
    radialSpeed ??
    (distance !== undefined && existing.distance !== undefined && elapsed > 0
      ? (distance - existing.distance) / elapsed
      : undefined)
  if (motion !== undefined)
    existing.node.playbackRate.setTargetAtTime(doppler(options.playbackRate ?? 1, motion), now, 0.05)
  if (elapsed > 0 || existing.distance === undefined || distance === undefined) {
    existing.distance = distance
    existing.time = now
  }
}
