import { readFileSync } from 'node:fs'
import { input as modelInput, local, save } from '../asset-source/source.ts'
import { prepareModel, sizes } from '../asset-read/read.ts'
import { soundInput, saveSound } from './prepare-sound.ts'
export const input = modelInput.extend({
  ...soundInput.pick({ loop: true, crossfade: true }).shape,
  file: modelInput.shape.file.or(soundInput.shape.file),
  class: modelInput.shape.class.or(soundInput.shape.class),
})
const processors = Object.fromEntries(Object.keys(sizes).map((kind) => [kind, prepareModel])) as Record<
  keyof typeof sizes,
  typeof prepareModel
>
export function prepareAsset3D(cwd: string, value: unknown) {
  const sound = soundInput.safeParse(value)
  if (sound.success) return saveSound(cwd, sound.data, readFileSync(local(cwd, sound.data.file)))
  const options = modelInput.parse(value)
  if ([options.height, options.longest, options.scale].filter(Boolean).length > 1)
    throw Error('Choose just one of --height, --longest or --scale.')
  const source = readFileSync(local(cwd, options.file))
  const prepare = processors[options.class]
  const model = prepare(source, options)
  return save(cwd, options, source, model)
}
