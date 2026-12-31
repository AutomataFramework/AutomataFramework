import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { parseSync } from 'rolldown/utils'
import modules from '../../packages/3d/modules.json' with { type: 'json' }

const root = 'packages/3d/src'
const entries = readdirSync(root, { recursive: true, withFileTypes: true })
const sources = entries
  .filter((entry) => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
  .map((entry) => posix.relative(root, posix.join(entry.parentPath.replaceAll('\\', '/'), entry.name)))

test('3D module paths, source files and folders are independent of look names', () => {
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  expect([...modules, ...folders, ...sources].filter((name) => /vintage|modern/i.test(name))).toEqual([])
})

const presets = new Set(['modern', 'vintage', 'vintageLowPixel', 'vintageHighPixel'])
const entriesWithPresets = new Set(['look.ts', 'look-engine/presets/presets.ts'])

function parse(file: string) {
  const result = parseSync(file, readFileSync(root + '/' + file, 'utf8'))
  if (result.errors.length) throw Error(file + ': ' + result.errors[0]!.message)
  return result
}

test('only look presets carry look-prefixed names', () => {
  const found: string[] = []
  for (const file of sources)
    for (const statement of parse(file).module.staticExports)
      for (const { exportName, importName, moduleRequest } of statement.entries) {
        const name = exportName.name
        if (name && /^(vintage|modern)/i.test(name) && !(entriesWithPresets.has(file) && presets.has(name)))
          found.push(file + ': ' + name)
        if (importName.kind === 'AllButDefault' && moduleRequest) {
          const target = posix.join(posix.dirname(file), moduleRequest.value)
          if (entriesWithPresets.has(target)) found.push(file + ': * from ' + target)
        }
      }
  expect(found).toEqual([])
})
