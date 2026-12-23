import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, globSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import type { Browser } from '@playwright/test'
import type { JSONReportSuite } from '@playwright/test/reporter'
import { API } from 'typescript/unstable/sync'
import { bundle } from '../../tests/lib/bundle.ts'
import type { check } from '../shaders/compile.ts'

export function publicApi() {
  const api = new API()
  const entries: Record<string, string[]> = {}
  try {
    const [project] = api.updateSnapshot({ openProjects: [resolve('tsconfig.json')] }).getProjects()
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
        const path = resolve(root, target.types.replace('./dist/', './src/').replace('.d.ts', '.ts'))
        const matches = path.includes('*') ? globSync(path.replaceAll('\\', '/')).toSorted() : [path]
        if (!matches.length) throw Error('Missing public entries for ' + key)
        for (const match of matches) {
          const file = project!.program.getSourceFile(match)
          const symbol = file && project!.checker.getSymbolAtLocation(file)
          if (!symbol) throw Error('Missing public entry ' + key)
          const name = key.replace('*', match.slice(path.indexOf('*'), -3))
          entries[name] = project!.checker
            .getExportsOfModule(symbol)
            .map((item) => item.name)
            .toSorted()
        }
      }
    }
  } finally {
    api.close()
  }
  return entries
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

export async function shaders(browser: Browser) {
  const page = await browser.newPage()
  try {
    await page.route('https://shaders.test/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    )
    await page.goto('https://shaders.test/')
    return await page.evaluate(
      async (code) => {
        const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
        const compiler: { check: typeof check } = await import(url)
        const { sources, failures } = await compiler.check(false)
        if (failures.length) throw Error(JSON.stringify(failures[0]))
        return sources
      },
      await bundle('scripts/shaders/compile.ts'),
    )
  } finally {
    await page.close()
  }
}
