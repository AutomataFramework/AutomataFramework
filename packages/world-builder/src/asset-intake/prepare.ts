import { intakeSettings, names } from '../asset-settings/import.ts'
import { cleanModel } from '../asset-settings/pixels.ts'
import { readFileSync } from 'node:fs'
import { input as modelInput, local, save } from './source.ts'
import { prepareModel, sizes } from '../asset-shape/read.ts'
import { pictureInput } from '../picture-classes/input.ts'
import { preparePicture, input as visualInput } from './prepare-picture.ts'
import type { OpenBrowser } from '../picture-classes/decode.ts'
import { soundInput, prepareSoundFile } from './prepare-sound.ts'
import { z } from 'zod'
const levels = z.int().min(0).max(3).optional()
export const input = visualInput.omit({ pivot3D: true, levels: true }).extend({
  levels: z.preprocess((value) => (typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value), levels),
  ...soundInput.pick({ loop: true, crossfade: true }).shape,
  file: visualInput.shape.file.or(soundInput.shape.file),
  class: visualInput.shape.class.or(soundInput.shape.class).optional(),
})
/**
 * Prepares a sound or visual asset for the project.
 * @param cwd - Game project directory.
 * @param value - Asset preparation request.
 * @param browser - Opens a browser for decoding when needed.
 */
export function prepareAsset<Options extends { class: keyof typeof sizes }>(cwd: string, value: Options): string
export function prepareAsset(cwd: string, value: unknown, browser?: OpenBrowser): string | Promise<string>
export function prepareAsset(cwd: string, value: unknown, browser?: OpenBrowser) {
  return prepare(cwd, value, browser)
}

export function prepare(cwd: string, value: unknown, browser?: OpenBrowser, say?: (line: string) => void) {
  const { id } = modelInput.pick({ id: true }).parse(value)
  const { options: raw, prior, finish } = intakeSettings(cwd, id, value as Record<string, unknown>)
  const sound = soundInput.safeParse(raw)
  if (sound.success) {
    const made = prepareSoundFile(cwd, sound.data, browser)
    return typeof made === 'string' ? finish(made) : made.then(finish)
  }
  const { levels: requested, ...visual } = raw
  const parsed = visualInput.parse(visual)
  if (pictureInput.shape.class.safeParse(parsed.class).success)
    return preparePicture(cwd, parsed, browser, prior?.pixelArt).then(finish)
  const options = modelInput.parse({
    ...visual,
    pivot3D: prior?.pivot3D,
    levels: prior?.levels,
    ...(levels.parse(requested) && { detailLevels: requested }),
  })
  if ([options.height, options.longest, options.scale].filter(Boolean).length > 1)
    throw Error('Choose just one of --height, --longest or --scale.')
  const source = readFileSync(local(cwd, options.file))
  if (prior && say) names(source, prior, say)
  const build = (bytes: Uint8Array) => finish(save(cwd, options, source, prepareModel(bytes, options)))
  const checked = cleanModel(cwd, source, prior, !!say)
  return checked instanceof Promise ? checked.then(build) : build(checked)
}
