import { unlinkSync } from 'node:fs'
import { hash, settingsHash, checkPictures, retiredCopies } from '../picture-classes/manifest.ts'
import { pictureInput } from '../picture-classes/input.ts'
import type { preparePictures } from '../picture-vintage/prepare.ts'
import { input, local, write, checkModels3D } from '../asset-source/source.ts'
const provenance = input.pick({ origin: true, clearance: true })
const picture = pictureInput.extend(provenance.shape)
export function checkAssets3D(cwd: string, listed: Set<string>) {
  return [...checkModels3D(cwd, listed), ...checkPictures((path) => local(cwd, path), provenance)]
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
    source: { path: file, sha256: hash(Buffer.concat(sources)) },
    optionsHash: settingsHash({ ...options, platformDecode }),
    outputs: Array.from(files, ([path, bytes]) => ({ path, sha256: hash(bytes) })),
    range,
    platformDecode,
  }
  const folder = 'public/textures/' + options.id
  const retired = retiredCopies((name) => local(cwd, folder + '/' + name), options.id, options.class, files)
  write(cwd, folder, options.class + '.manifest.json', manifest, files)
  for (const path of retired) unlinkSync(path)
  return folder
}
