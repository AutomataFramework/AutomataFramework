// Runs the browser specs of the packages you name, on this machine. CI leaves the 3D packages out until a GPU runner
// exists, so run `pnpm test:browser:3d` for a change to 3D drawing and at each gate (owner, 2026-12-23).
//
// Usage: node scripts/test-browser.ts --3d [<3D package>...] [<Playwright option>...]
//    or: node scripts/test-browser.ts --package <package>... [<Playwright option>...]
// Give an option its value with `=`, as in `--project=tablet`; a word on its own is read as a package.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { localBrowser3DPackages, readPackages } from './package-graph.ts'
import { playwrightCli } from './select-browser-tests.ts'

/** The arguments for `playwright test`: one path filter for each package, then the options as given. */
export function browserArguments(args: string[], packages: string[]): string[] {
  const [mode, ...rest] = args
  if (mode !== '--3d' && mode !== '--package') throw new Error('Start with --3d or --package.')
  const options = rest.filter((arg) => arg.startsWith('-'))
  const named = [...new Set(rest.filter((arg) => !arg.startsWith('-')))]
  const allowed: readonly string[] = mode === '--3d' ? localBrowser3DPackages : packages
  const unknown = named.filter((name) => !allowed.includes(name))
  if (unknown.length > 0) throw new Error(`${unknown.join(', ')} is not one of ${allowed.join(', ')}.`)
  if (mode === '--package' && named.length === 0) throw new Error(`Name a package: ${allowed.join(', ')}.`)
  // Playwright matches each filter anywhere in a spec's path, so the closing slash keeps `3d` out of `base-3d`.
  return [...(named.length > 0 ? named : allowed).map((name) => `packages/${name}/`), ...options]
}

if (import.meta.main) {
  const root = join(import.meta.dirname, '..')
  let filters: string[]
  try {
    filters = browserArguments(process.argv.slice(2), Object.keys(readPackages(root)))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
  const { status } = spawnSync(process.execPath, [playwrightCli, 'test', ...filters], { cwd: root, stdio: 'inherit' })
  process.exit(status ?? 1)
}
