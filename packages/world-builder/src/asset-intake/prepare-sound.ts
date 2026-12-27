import { readFileSync } from 'node:fs'
import { input, local, write } from './source.ts'
import type { OpenBrowser } from '../picture-classes/decode.ts'
import { prepareSound as encodeSound, soundFields, decodeSound, type DecodeAudio } from '../sounds/prepare.ts'
export const soundInput = input.pick({ id: true, origin: true, clearance: true }).extend(soundFields.shape).strict()
type Options = ReturnType<typeof soundInput.parse>
export function prepareSoundFile(cwd: string, options: Options, browser?: OpenBrowser, decodeAudio?: DecodeAudio) {
  const source = readFileSync(local(cwd, options.file))
  function save(decoded?: Awaited<ReturnType<DecodeAudio>>) {
    const { manifest, files } = encodeSound(options, source, decoded)
    return write(cwd, 'public/sounds/' + options.id, 'manifest.json', manifest, files)
  }
  return options.file.endsWith('.wav') ? save() : decodeSound(source, options.file, browser, decodeAudio).then(save)
}
/**
 * Prepares a sound asset after validating its input.
 * @param cwd - Game project directory.
 * @param value - Sound preparation request.
 * @param decodeAudio - Optional audio decoder.
 */
export async function prepareSound(cwd: string, value: unknown, decodeAudio?: DecodeAudio) {
  return prepareSoundFile(cwd, soundInput.parse(value), undefined, decodeAudio)
}
