import { cpSync } from 'node:fs'
import { join, resolve } from 'node:path'
const root = resolve(import.meta.dirname, '../../..')
export function project(directory: string, name: string) {
  const source = name === 'starter-3d' ? 'create-automata/template-3d' : 'examples-3d/' + name
  const cwd = join(directory, name)
  cpSync(join(root, 'packages', source, 'public'), join(cwd, 'public'), {
    recursive: true,
    filter: (path) => !path.endsWith('built'),
  })
  return cwd
}
