import type { PixelArtSettings } from '@automataframework/core'
import { preparePixels } from '../asset-settings/pixels.ts'
import { checkMarkedPicture } from './check.ts'
import { savePictures } from './picture-source.ts'
import { readFileSync } from 'node:fs'
import type { z } from 'zod'
import { input as modelInput, local } from './source.ts'
import { pictureInput } from '../picture-classes/input.ts'
import { preparePictures } from '../picture-materials/prepare.ts'
import type { OpenBrowser } from '../picture-classes/decode.ts'
export const input = modelInput.extend({
  ...pictureInput.shape,
  file: modelInput.shape.file.or(pictureInput.shape.file),
  class: modelInput.shape.class.or(pictureInput.shape.class),
})

export async function preparePicture(
  cwd: string,
  value: z.infer<typeof input>,
  browser?: OpenBrowser,
  mark?: PixelArtSettings,
) {
  const options = pictureInput.parse({ ...value, flipGreen: value.flipGreen ?? value['flip-green'] })
  const sources = options.file.split(',').map((path) => readFileSync(local(cwd, path)))
  await Promise.all(options.file.split(',').map((path, index) => checkMarkedPicture(cwd, path, sources[index]!)))
  const inputs = mark
    ? await Promise.all(sources.map(async (source) => Buffer.from(await preparePixels(cwd, source, mark))))
    : sources
  const result = await preparePictures(inputs, options, browser, cwd)
  return savePictures(cwd, { ...value, ...options }, sources, result)
}
