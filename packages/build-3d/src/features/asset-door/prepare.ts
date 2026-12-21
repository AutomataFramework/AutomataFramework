import { readFileSync } from 'node:fs'
import { input as modelInput, local, save } from '../asset-source/source.ts'
import { prepareModel, sizes } from '../asset-read/read.ts'
import { pictureInput } from '../picture-classes/input.ts'
import { preparePicture, input } from './prepare-picture.ts'
import type { OpenBrowser } from '../platform-decode/decode.ts'
export { input }
const processors = Object.fromEntries(Object.keys(sizes).map((kind) => [kind, prepareModel])) as Record<
  keyof typeof sizes,
  typeof prepareModel
>
export function prepareAsset3D<Options extends { class: keyof typeof sizes }>(cwd: string, value: Options): string
export function prepareAsset3D(cwd: string, value: unknown, browser?: OpenBrowser): string | Promise<string>
export function prepareAsset3D(cwd: string, value: unknown, browser?: OpenBrowser) {
  const parsed = input.parse(value)
  if (pictureInput.shape.class.safeParse(parsed.class).success) return preparePicture(cwd, parsed, browser)
  const options = modelInput.parse(value)
  if ([options.height, options.longest, options.scale].filter(Boolean).length > 1)
    throw Error('Choose just one of --height, --longest or --scale.')
  const source = readFileSync(local(cwd, options.file))
  const prepare = processors[options.class]
  const model = prepare(source, options)
  return save(cwd, options, source, model)
}
