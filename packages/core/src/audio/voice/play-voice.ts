import { seededRandom } from '../../numbers/random.ts'
import type { SoundVoice } from '../../audio-content/sound.ts'

function duration(seconds: SoundVoice['seconds']) {
  return seconds.attack + seconds.hold + seconds.release
}

export async function renderVoice(voice: SoundVoice, sampleRate: number) {
  let length = duration(voice.seconds)
  for (const layer of voice.layers ?? [])
    length = Math.max(length, (layer.delay ?? 0) + duration(layer.seconds ?? voice.seconds))
  const context = new OfflineAudioContext(1, Math.ceil(length * sampleRate), sampleRate)
  playVoice(context, context.destination, voice, 1)
  return context.startRendering()
}

/**
 * Schedule one sound. A shared start time keeps successive shell cues on the same clock.
 * @param context - Audio scheduling context.
 * @param output - Destination audio node.
 * @param voice - Voice definition to play.
 * @param gain - Playback gain.
 * @param start - Start time in audio context seconds.
 */
export function playVoice(
  context: BaseAudioContext,
  output: AudioNode,
  voice: SoundVoice,
  gain: number,
  start = context.currentTime,
): void {
  playTone(context, output, voice, gain, start)
  for (const layer of voice.layers ?? []) {
    const tone = {
      wave: layer.wave,
      hertz: layer.hertz ?? voice.hertz,
      seconds: layer.seconds ?? voice.seconds,
      seed: layer.seed ?? voice.seed,
    }
    playTone(context, output, tone, gain * (layer.gain ?? 1), start + (layer.delay ?? 0))
  }
}

function playTone(context: BaseAudioContext, output: AudioNode, voice: SoundVoice, gain: number, start: number) {
  if (!Number.isFinite(gain) || gain <= 0 || !Number.isFinite(start) || start < 0) return
  const { wave, hertz, seconds, seed } = voice
  if (!Number.isFinite(hertz.from) || hertz.from <= 0 || !Number.isFinite(hertz.to) || hertz.to <= 0) return
  if (seconds.attack < 0 || seconds.hold < 0 || seconds.release < 0) return
  const total = duration(seconds)
  const end = start + total
  if (!Number.isFinite(end) || total <= 0) return
  const envelope = context.createGain()
  const level = envelope.gain
  const peak = start + seconds.attack
  level.setValueAtTime(seconds.attack ? 0.0001 : gain, start)
  if (seconds.attack) level.exponentialRampToValueAtTime(gain, peak)
  if (seconds.hold) level.setValueAtTime(gain, peak + seconds.hold)
  if (seconds.release) level.exponentialRampToValueAtTime(0.0001, end)
  envelope.connect(output)
  let source: AudioScheduledSourceNode
  if (wave === 'noise') {
    // A filter can keep ringing after its input stops.
    level.setValueAtTime(0, end + 1 / context.sampleRate)
    const noise = context.createBufferSource()
    const buffer = context.createBuffer(1, Math.ceil(total * context.sampleRate), context.sampleRate)
    const samples = buffer.getChannelData(0)
    const random = seededRandom(seed ?? 0)
    for (let index = 0; index < samples.length; index++) samples[index] = random() * 2 - 1
    noise.buffer = buffer
    const filter = context.createBiquadFilter()
    filter.frequency.setValueAtTime(hertz.from, start)
    filter.frequency.linearRampToValueAtTime(hertz.to, end)
    noise.connect(filter).connect(envelope)
    source = noise
  } else {
    const oscillator = context.createOscillator()
    oscillator.type = wave === 'saw' ? 'sawtooth' : wave
    oscillator.frequency.value = hertz.from
    if (hertz.from !== hertz.to) {
      oscillator.frequency.setValueAtTime(hertz.from, start)
      oscillator.frequency.linearRampToValueAtTime(hertz.to, end)
    }
    oscillator.connect(envelope)
    source = oscillator
  }
  source.start(start)
  source.stop(end)
}
