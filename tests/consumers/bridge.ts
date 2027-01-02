import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../', import.meta.url))
const source = join(root, 'tests/fixtures/external-bridge')
function pnpm(cwd: string, ...args: string[]) {
  if (process.platform === 'win32' && !process.versions.bun)
    execFileSync('cmd.exe', ['/d', '/c', 'pnpm', ...args], { cwd })
  else execFileSync('pnpm', args, { cwd })
}

export function installBridge() {
  const outside = mkdtempSync(join(tmpdir(), 'bridge-'))
  const folder = join(outside, 'external-bridge')
  const cleanup = () => rmSync(outside, { recursive: true, force: true, maxRetries: 3 })
  function run(command: string, ...args: string[]) {
    return execFileSync(command, args, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  }

  try {
    cpSync(source, folder, { recursive: true })
    const { dependencies } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
    const overrides = []
    for (const key of Object.keys(dependencies)) {
      if (!key.startsWith('@automataframework/')) continue
      const name = key.split('/')[1]!
      pnpm(join(root, 'packages', name), 'pack', '--out', resolve(outside, name + '.tgz'))
      overrides.push("  '" + key + "': file:./" + name + '.tgz')
    }
    writeFileSync(
      join(outside, 'pnpm-workspace.yaml'),
      ["packages: ['external-bridge']", 'overrides:', ...overrides, ''].join('\n'),
    )
    pnpm(outside, 'install', '--prefer-offline', '--ignore-scripts')
    function build() {
      run('node', 'build.ts')
      pnpm(folder, 'exec', 'vite', 'build')
    }
    return { folder, run, build, cleanup }
  } catch (error) {
    cleanup()
    throw error
  }
}
