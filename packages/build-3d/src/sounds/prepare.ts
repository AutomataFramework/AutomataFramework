import { bakeDigest3D } from '@automataframework/3d/bake'
import { platformAudio, type OpenBrowser } from '../picture-classes/decode.ts'
import { settingsHash } from '../picture-classes/manifest.ts'
import { z } from 'zod'
import { normalize } from './measure.ts'
import { shape } from './shape.ts'
import { readWav, writeWav, type AudioSamples } from '../codecs/wav.ts'

export const classes = {
  emitter: { stereo: false, rate: 44100, target: -16, seconds: 6, bytes: 530000 },
  voice: { stereo: false, rate: 22050, target: -18, seconds: 20, bytes: 900000 },
  interface: { stereo: false, rate: 44100, target: -18, seconds: 2, bytes: 180000 },
  ambience: { stereo: true, rate: 32000, target: -24, seconds: 30, bytes: 3900000 },
  music: { stereo: true, rate: 44100, target: -18, seconds: 90, bytes: 15900000 },
}
export const soundFields = z.object({
  class: z.enum(Object.keys(classes) as (keyof typeof classes)[]),
  file: z.string().regex(/^intake\/(?:[\w-]+\/)*[\w.-]+\.(wav|mp3|ogg)$/),
  loop: z.boolean().optional(),
  crossfade: z.coerce.number().positive().optional(),
})
type Options = z.infer<typeof soundFields> & { id: string; origin: string; clearance: string }
type Decoded = AudioSamples & { browserVersion: string }
export type DecodeAudio = (bytes: Uint8Array, format: 'mp3' | 'ogg') => Promise<Decoded>
export async function decodeSound(
  source: Uint8Array,
  file: string,
  browser?: OpenBrowser,
  decodeAudio?: DecodeAudio,
): Promise<Decoded> {
  if (decodeAudio) return decodeAudio(source, file.endsWith('.mp3') ? 'mp3' : 'ogg')
  const { channels, sampleRate, platformDecode } = await platformAudio(source, browser)
  return { channels, sampleRate, browserVersion: platformDecode! }
}
function checkSeam({ channels, sampleRate }: AudioSamples) {
  for (const samples of channels) {
    let largest = 0
    for (let index = Math.max(1, samples.length - Math.round(sampleRate / 100) + 1); index < samples.length; index++)
      largest = Math.max(largest, Math.abs(samples[index]! - samples[index - 1]!))
    if (Math.abs(samples[0]! - samples.at(-1)!) > largest)
      throw Error('The loop clicks at its seam, so try --crossfade 50.')
  }
}
export function prepareSound(options: Options, source: Uint8Array, decoded?: Decoded) {
  const { file, id, ...settings } = options
  const { stereo, rate, target, seconds, bytes } = classes[settings.class]
  const audio = shape(decoded ?? readWav(source), rate, stereo, !!settings.loop, settings.crossfade)
  const frames = audio.channels[0]!.length
  const size = 44 + frames * audio.channels.length * 2
  if (frames > seconds * rate || size > bytes)
    throw Error(
      `Shorten this ${settings.class} from ${frames / rate} s and ${size} bytes to at most ${seconds} s and ${bytes} bytes.`,
    )
  const { output, before, after } = normalize(audio, target)
  if (settings.loop) checkSeam(output)
  const data = writeWav(output)
  const manifest = {
    id,
    ...settings,
    source: { path: file, sha256: bakeDigest3D(source) },
    optionsHash: settingsHash(settings),
    outputs: [{ path: 'sound.wav', sha256: bakeDigest3D(data) }],
    browserVersion: decoded?.browserVersion,
    before,
    after,
    sampleRate: rate,
    channels: audio.channels.length,
    frames,
  }
  return { manifest, files: new Map([['sound.wav', data]]) }
}
