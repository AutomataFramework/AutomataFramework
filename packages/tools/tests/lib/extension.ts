import { afterEach } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { firstUid, coreKinds, writeContent } from '@automataframework/core'
import { templateGame } from './tools.ts'
import { extensionKind, type ExtensionManifest } from '../../src/sync/index.ts'

const folders: string[] = []
afterEach(() => {
  for (const cwd of folders.splice(0)) rmSync(cwd, { recursive: true, force: true })
})
export const description = (id: string): ExtensionManifest => ({
  format: 1,
  id,
  kind: 'extension',
  label: id,
  version: '1',
  framework: '1',
  files: {},
  offers: {},
})
export function fixture() {
  const cwd = templateGame()
  folders.push(cwd)
  const read = (path: string) => readFileSync(join(cwd, path), 'utf8')
  function write(path: string, content: string) {
    const file = join(cwd, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  function add(entry: ExtensionManifest) {
    write(
      'extensions/' + entry.id + '/extension.json',
      writeContent(extensionKind, { ...entry, uid: firstUid('extension', entry.id) }),
    )
  }
  function project(fields: object) {
    write(
      'public/automata.json',
      writeContent(coreKinds.manifest, { ...JSON.parse(read('public/automata.json')), ...fields }),
    )
  }
  return { cwd, read, write, add, project }
}
