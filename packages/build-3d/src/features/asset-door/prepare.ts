import { readFileSync } from 'node:fs'
import { input, local, save } from '../asset-source/source.ts'
import { prepareModel, sizes } from '../asset-read/read.ts'
export { input }
const processors = Object.fromEntries(Object.keys(sizes).map((kind) => [kind, prepareModel])) as Record<
  keyof typeof sizes,
  typeof prepareModel
>
export function prepareAsset3D(cwd: string, value: unknown) {
  const options = input.parse(value)
  if ([options.height, options.longest, options.scale].filter(Boolean).length > 1)
    throw Error('Choose just one of --height, --longest or --scale.')
  const source = readFileSync(local(cwd, options.file))
  const prepare = processors[options.class]
  const model = prepare(source, options)
  return save(cwd, options, source, model)
}
