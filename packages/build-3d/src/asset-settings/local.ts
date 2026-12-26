import { lstatSync } from 'node:fs'
import { join } from 'node:path'
export function local(cwd: string, path: string) {
  let target = cwd
  for (const part of path.split('/')) {
    target = join(target, part)
    if (lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error('Use a local file without symbolic links.')
  }
  return target
}
