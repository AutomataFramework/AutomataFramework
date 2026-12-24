import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, globSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Browser } from '@playwright/test'
import type { JSONReportSuite } from '@playwright/test/reporter'
import { API, SymbolFlags, type Checker, type Symbol } from 'typescript/unstable/sync'
import type * as Compile from '../shaders/compile.ts'
import type * as Modules from '../shaders/modules.ts'
import { loadShaders, openShaderPage } from '../shaders/page.ts'

function signature(checker: Checker, item: Symbol) {
  const symbol = item.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item
  const declarations = symbol.declarations.map((handle) => {
    const node = handle.resolve()
    if (!node) throw Error('Missing declaration for ' + item.name)
    return node
      .getText()
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
  })
  if (!declarations.length) throw Error('Missing public type for ' + item.name)
  return item.name + ': ' + declarations.join(' ')
}

export function publicApi(surface: 'names' | 'declarations' = 'names') {
  // TypeScript's synchronous API needs Node's pipe descriptors, which Bun lacks on Linux.
  if (process.versions.bun) {
    const output = execFileSync('node', [fileURLToPath(import.meta.url), surface], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
    return JSON.parse(output) as Record<string, string[]>
  }
  const api = new API()
  const entries: Record<string, string[]> = {}
  try {
    const config = surface === 'names' ? 'tsconfig.json' : 'tests/characterization/declarations.json'
    const [project] = api.updateSnapshot({ openProjects: [resolve(config)] }).getProjects()
    for (const folder of readdirSync('packages').toSorted()) {
      const root = resolve('packages', folder)
      const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
      const exports: Record<string, string | { types: string }> = manifest.exports ?? {}
      for (const [suffix, target] of Object.entries(exports)) {
        const key = manifest.name + suffix.slice(1)
        if (typeof target === 'string') {
          entries[key] = [target]
          continue
        }
        const source = target.types.replace('./dist/', './src/').replace('.d.ts', '.ts')
        const path = resolve(root, surface === 'names' ? source : target.types)
        const matches = path.includes('*') ? globSync(path.replaceAll('\\', '/')).toSorted() : [path]
        if (!matches.length) throw Error('Missing public entries for ' + key)
        for (const match of matches) {
          const file = project!.program.getSourceFile(match)
          const symbol = file && project!.checker.getSymbolAtLocation(file)
          if (!symbol) throw Error('Missing public entry ' + key)
          const name = key.replace('*', match.slice(path.indexOf('*'), surface === 'names' ? -3 : -5))
          entries[name] = project!.checker
            .getExportsOfModule(symbol)
            .map((item) => (surface === 'names' ? item.name : signature(project!.checker, item)))
            .toSorted()
        }
      }
    }
  } finally {
    api.close()
  }
  return entries
}

if (import.meta.main) {
  const surface = process.argv[2]
  if (surface !== 'names' && surface !== 'declarations') throw Error('Expected names or declarations')
  process.stdout.write(JSON.stringify(publicApi(surface)))
}

export function journeys() {
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli')
  const env = { ...process.env }
  delete env.PLAYWRIGHT_JSON_OUTPUT_FILE
  delete env.PLAYWRIGHT_JSON_OUTPUT_NAME
  const report = execFileSync(process.execPath, [cli, 'test', '--list', '--reporter=json'], {
    encoding: 'utf8',
    env,
    maxBuffer: 64 * 1024 * 1024,
  })
  const names: string[] = []
  function visit(suite: JSONReportSuite, parents: string[]) {
    const path = [...parents, suite.title.replaceAll('\\', '/')]
    for (const spec of suite.specs) names.push([...path, spec.title].join(' / '))
    for (const child of suite.suites ?? []) visit(child, path)
  }
  for (const suite of JSON.parse(report).suites) visit(suite, [])
  if (!names.length) throw Error('No browser journeys')
  return names.toSorted()
}

/** The composed texts of the GPU layer, and then one line for each TSL program with the hashes of its texts. */
export async function shaders(browser: Browser) {
  const page = await browser.newPage()
  try {
    await openShaderPage(page)
    const compiler = await loadShaders<typeof Compile>(page, 'scripts/shaders/compile.ts')
    const { sources, failures } = await compiler.evaluate((module) => module.check(false))
    if (failures.length) throw Error(JSON.stringify(failures[0]))
    const modules = await loadShaders<typeof Modules>(page, 'scripts/shaders/modules.ts')
    const webgpu = await modules.evaluate((module) => module.buildModules('webgpu'))
    const webgl2 = await modules.evaluate((module) => module.buildModules('webgl2'))
    return [...sources, ...webgpu.lines, ...webgl2.lines]
  } finally {
    await page.close()
  }
}
