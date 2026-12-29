import { issuesToProblems } from '../lib/issues-to-problems.ts'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseJson } from '@automataframework/core'
import { extensionKind, type ExtensionManifest } from './manifest.ts'
import { extensionIndex, heading, ordered, type Enabled } from './index-source.ts'

const read = (file: string) => readFileSync(file, 'utf8')
export function extensionFolder(cwd: string, key: string) {
  return join(cwd, key.startsWith('./') ? 'extensions' : 'node_modules', key)
}

export function discover(cwd: string) {
  const root = join(cwd, 'extensions')
  const project = join(cwd, 'public', 'automata.json')
  const parsed = existsSync(project) && parseJson(read(project))
  const names = parsed && parsed.ok && (parsed.value as { extensions?: unknown } | null)?.extensions
  const listed = Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string') : []
  const on = new Map<string, ExtensionManifest>()
  function add(key: string, file: string) {
    const result = extensionKind.schema.safeParse(JSON.parse(read(file)))
    if (!result.success)
      throw Error(
        key +
          '/extension.json: ' +
          issuesToProblems(file, result.error.issues, () => 1)
            .map(
              ({ path, message }) =>
                path.join('.') +
                ': ' +
                message +
                (path[0] === 'inspectorActions'
                  ? ' Give an id, label, existing kind or component in "on" and either a command in "tool" or changes in "set".'
                  : ''),
            )
            .join('\n'),
      )
    if (key.startsWith('./') && listed.includes('!' + result.data.id)) return
    on.set(key, result.data)
  }
  if (existsSync(root))
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const file = join(root, entry.name, 'extension.json')
      if (entry.isDirectory() && existsSync(file) && !listed.includes('!' + entry.name)) add('./' + entry.name, file)
    }
  for (const key of listed) {
    if (!/^(?:@[\w.-]+\/)?[a-z][\w.-]*$/.test(key)) continue
    const folder = extensionFolder(cwd, key)
    const pack = join(folder, 'package.json')
    if (!existsSync(pack)) continue
    const marker = (JSON.parse(read(pack)) as { automata?: { extension?: unknown } }).automata?.extension
    if (marker === 'extension.json' || marker === './extension.json') add(key, join(folder, 'extension.json'))
  }
  const result = ordered(on)
  if (!result.ok) throw Error(result.problems.map((problem) => problem.message + ' ' + problem.fix).join('\n'))
  return result.value
}

export function syncIndex(cwd: string, on: Enabled) {
  const root = join(cwd, 'extensions')
  const file = join(root, 'index.ts')
  const previous = existsSync(file) ? read(file).replaceAll('\r\n', '\n') : undefined
  if (!on.size && !previous?.startsWith(heading)) return
  const source = extensionIndex(on)
  if (!source.ok) throw Error(source.problems[0]!.message)
  if (source.value === previous) return
  if (previous !== undefined && !previous.startsWith(heading))
    throw Error('Move the hand-written extensions/index.ts before generating the extension list.')
  mkdirSync(root, { recursive: true })
  writeFileSync(file, source.value)
}
