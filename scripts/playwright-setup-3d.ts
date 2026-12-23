import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import type { FullConfig, JSONReportSuite } from '@playwright/test/reporter'
import { resolve } from 'node:path'
import { buildExamples, prepareCrate } from './environment-examples.ts'

export function selectedFiles(config: Pick<FullConfig, 'rootDir'>, args = process.argv.slice(2)) {
  if (args.length === 1 && args[0] === 'test') return undefined
  const list = args.find((arg) => arg.startsWith('--test-list='))
  if (list && args.every((arg) => arg === 'test' || /^--(test-list|workers|reporter)=/.test(arg))) {
    const lines = readFileSync(list.slice('--test-list='.length), 'utf8').split(/\r?\n/).filter(Boolean)
    const paths = lines.map((line) => /^\[[^\]]+\] › (.+\.spec\.ts)$/.exec(line)?.[1])
    if (paths.every((path) => path !== undefined)) return paths.map((path) => resolve(config.rootDir, path))
  }
  const env = { ...process.env }
  delete env.PLAYWRIGHT_JSON_OUTPUT_FILE
  delete env.PLAYWRIGHT_JSON_OUTPUT_NAME
  const listing = execFileSync(process.execPath, [process.argv[1]!, ...args, '--list', '--reporter=json'], {
    env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const suites: JSONReportSuite[] = JSON.parse(listing).suites
  return suites.map((suite) => resolve(config.rootDir, suite.file))
}

export default async function setup(config: FullConfig) {
  const selected = selectedFiles(config)?.map((path) => path.replaceAll('\\', '/'))
  if (!selected || selected.some(needsPair)) await (await import('./figure-example.ts')).buildPair()
  if (!selected || selected.some((path) => /\bbuildProps\b/.test(readFileSync(path, 'utf8')))) {
    prepareCrate()
  }
  if (selected?.some((path) => path.includes('/3d/tests/modern/')))
    selected.push(resolve(import.meta.dirname, '../packages/examples-3d/modern/tests/modern.spec.ts'))
  const { built, elapsed } = buildExamples({ tests: () => selected })
  console.log('Browser setup built ' + built + ' environments in ' + elapsed.toFixed(2) + ' ms.')
}

export function needsPair(path: string) {
  return (
    /\/examples-3d\/(figure|pose|capsule|troupe|camera|orbit|world|props|modern|looks|sectors)\//.test(
      path.replaceAll('\\', '/'),
    ) ||
    /\bbuild(Figure|Pose|Capsule|Troupe|Camera|Orbit|World|Props|Modern|Looks|Sectors|3D)\b/.test(
      readFileSync(path, 'utf8'),
    )
  )
}
