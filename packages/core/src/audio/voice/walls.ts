import type { Engine } from '../../engine/types.ts'
import { soundPort, transmission, type SoundOcclusion, type Voice } from '../../sound-port/occlusion.ts'

/**
 * Attenuates and filters positioned sounds for this engine without changing simulation hearing.
 * @param engine - Engine whose voices follow the listener.
 * @param occlusion - Transmission from the ear to the sound, or null to restore unfiltered playback.
 * @example `setSoundOcclusion(engine, (ear, sound) => crossesWall(ear, sound) ? 0.5 : 1)`
 */
export function setSoundOcclusion(engine: Engine, occlusion: SoundOcclusion | null): void {
  const port = soundPort(engine)!
  port.apply = (context, voice, ear) => {
    const { options, listener2D, listener3D } = voice.location
    const listener = options.position3D ? listener3D?.position3D : listener2D?.position2D
    update(context, voice, transmission(occlusion, ear ?? listener, options.position3D ?? options.position2D))
  }
  port.listeners?.forEach((refresh) => refresh())
}

// Insert the wall before the existing envelope so fades and distance automation stay independent.
function update(context: BaseAudioContext, voice: Voice, factor: number) {
  if ((voice.stage?.factor ?? 1) === factor) return
  if (factor === 1) return voice.stage!.disconnect(true)
  if (!voice.stage) {
    const { node, output } = voice
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    const volume = context.createGain()
    node.disconnect()
    node.connect(filter).connect(volume).connect(output)
    voice.stage = {
      factor,
      filter,
      volume,
      disconnect(restore) {
        node.disconnect()
        filter.disconnect()
        volume.disconnect()
        if (restore) node.connect(output)
        delete voice.stage
      },
    }
  }
  voice.stage.factor = factor
  voice.stage.volume.gain.setValueAtTime(factor, context.currentTime)
  voice.stage.filter.frequency.setValueAtTime((context.sampleRate / 2) * factor * factor, context.currentTime)
}
