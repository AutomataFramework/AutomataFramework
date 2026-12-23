import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

// Git for Windows ships both shells. PATH may instead select a WSL launcher with no distribution.
export function testShell(name: 'bash' | 'sh') {
  const git = process.platform === 'win32' && Bun.which('git')
  const shell = git && resolve(dirname(git), '../bin', name + '.exe')
  return shell && existsSync(shell) ? shell : name
}
