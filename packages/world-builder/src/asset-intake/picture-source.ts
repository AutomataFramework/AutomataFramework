import { bakeDigest } from '@automataframework/3d/bake'
import { checkSounds } from '../sounds/check.ts'
import { unlinkSync } from 'node:fs'
import { pictureSource, settingsHash, checkPictures, retiredCopies } from '../picture-classes/manifest.ts'
import { pictureInput } from '../picture-classes/input.ts'
import type { preparePictures } from '../picture-materials/prepare.ts'
import { input, local, write, checkModels } from './source.ts'
const provenance = input.pick({ origin: true, clearance: true })
const picture = pictureInput.extend(provenance.shape)
/**
 * Checks project assets against listed resources.
 * @param cwd - Game project directory.
 * @param listed - Listed resource paths.
 */
export function checkAssets(cwd: string, listed: Set<string>) {
  const resolve = (path: string) => local(cwd, path)
  const models = checkModels(cwd, listed)
  return models.concat(checkPictures(resolve, provenance), checkSounds(resolve, listed, provenance))
}
export function savePictures(
  cwd: string,
  value: unknown,
  sources: Buffer[],
  result: Awaited<ReturnType<typeof preparePictures>>,
) {
  const { file, ...options } = picture.parse(value)
  const { files, range, platformDecode } = result
  const manifest = {
    ...options,
    source: pictureSource(file, sources),
    optionsHash: settingsHash({ ...options, platformDecode }),
    outputs: Array.from(files, ([path, bytes]) => ({ path, sha256: bakeDigest(bytes) })),
    range,
    platformDecode,
  }
  const folder = 'public/textures/' + options.id
  const retired = retiredCopies((name) => local(cwd, folder + '/' + name), options.id, options.class, files)
  write(cwd, folder, options.class + '.manifest.json', manifest, files)
  for (const path of retired) unlinkSync(path)
  return folder
}
