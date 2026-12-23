import { checkMarkedPicture } from '../pixel-art/check.ts'
import { savePictures } from './picture-source.ts'
import { readFileSync } from 'node:fs'
import type { z } from 'zod'
import { input as modelInput, local } from '../asset-source/source.ts'
import { pictureInput } from '../picture-classes/input.ts'
import { preparePictures } from '../picture-vintage/prepare.ts'
import type { OpenBrowser } from '../platform-decode/decode.ts'
export const input = modelInput.extend({
  ...pictureInput.shape,
  file: modelInput.shape.file.or(pictureInput.shape.file),
  class: modelInput.shape.class.or(pictureInput.shape.class),
})

export async function preparePicture(cwd: string, value: z.infer<typeof input>, browser?: OpenBrowser) {
  const options = pictureInput.parse({ ...value, flipGreen: value.flipGreen ?? value['flip-green'] })
  const sources = options.file.split(',').map((path) => readFileSync(local(cwd, path)))
  await Promise.all(options.file.split(',').map((path, index) => checkMarkedPicture(cwd, path, sources[index]!)))
  const result = await preparePictures(sources, options, browser, cwd)
  return savePictures(cwd, { ...value, ...options }, sources, result)
}
