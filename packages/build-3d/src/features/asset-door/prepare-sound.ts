import { readFileSync } from 'node:fs'
import { input, local, write } from '../asset-source/source.ts'
import type { OpenBrowser } from '../platform-decode/decode.ts'
import { prepareSound, soundFields, decodeSound, type DecodeAudio } from '../sound-classes/prepare.ts'
export const soundInput = input.pick({ id: true, origin: true, clearance: true }).extend(soundFields.shape).strict()
type Options = ReturnType<typeof soundInput.parse>
export function prepareSoundFile(cwd: string, options: Options, browser?: OpenBrowser, decodeAudio?: DecodeAudio) {
  const source = readFileSync(local(cwd, options.file))
  function save(decoded?: Awaited<ReturnType<DecodeAudio>>) {
    const { manifest, files } = prepareSound(options, source, decoded)
    return write(cwd, 'public/sounds/' + options.id, 'manifest.json', manifest, files)
  }
  return options.file.endsWith('.wav') ? save() : decodeSound(source, options.file, browser, decodeAudio).then(save)
}
export async function prepareSound3D(cwd: string, value: unknown, decodeAudio?: DecodeAudio) {
  return prepareSoundFile(cwd, soundInput.parse(value), undefined, decodeAudio)
}
