import { readFileSync } from 'node:fs'
import { input, local, saveAsset } from '../asset-source/source.ts'
import { prepareSound, soundFields, type DecodeAudio } from '../sound-classes/prepare.ts'
export const soundInput = input.pick({ id: true, origin: true, clearance: true }).extend(soundFields.shape)
type Options = ReturnType<typeof soundInput.parse>
export function saveSound(
  cwd: string,
  options: Options,
  source: Uint8Array,
  decoded?: Awaited<ReturnType<DecodeAudio>>,
) {
  const { manifest, data } = prepareSound(options, source, decoded)
  return saveAsset(cwd, 'public/sounds/' + options.id, manifest, data)
}
export async function prepareSound3D(cwd: string, value: unknown, decodeAudio?: DecodeAudio) {
  const options = soundInput.parse(value)
  const source = readFileSync(local(cwd, options.file))
  const format = options.file.endsWith('.mp3') ? 'mp3' : 'ogg'
  const decoded = options.file.endsWith('.wav') ? undefined : await decodeAudio?.(source, format)
  return saveSound(cwd, options, source, decoded)
}
