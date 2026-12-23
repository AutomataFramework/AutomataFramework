import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'

const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const figure = /^asset\.extras\.(automataAuthor\.(baseSha256|recipeSha256)|automataBake\.source)$/
const environment = /^(revision|pictures|kits|palette|sha256|(sources|outputs)\.\d+\.sha256)$/
const prepared = /^(source\.(sha256|faces\.\d+)|optionsHash|outputs\.\d+\.sha256)$/

export function bake(file: string, input: Buffer) {
  const stamps: Record<string, string> = {}
  const name = basename(file)
  const bytes = Buffer.from(input)
  if (name === 'light.bin') {
    if (bytes.length <= 32) throw Error('Missing light values in ' + file)
    stamps.lightHash3D = bytes.toString('hex', 0, 32)
    bytes.fill(0, 0, 32)
  } else if (
    name.endsWith('.glb') ||
    name.endsWith('manifest.json') ||
    ['world.json', 'colliders.json'].includes(name)
  ) {
    const start = name.endsWith('.glb') ? 20 : 0
    const end = start ? start + bytes.readUInt32LE(12) : bytes.length
    const text = bytes.toString('utf8', start, end)
    const record = JSON.parse(text)
    const paths = start
      ? figure
      : name.endsWith('manifest.json')
        ? 'sources' in record
          ? environment
          : prepared
        : /^revision$/
    // Locate leaves in the original text. Reprinting JSON would hide whitespace, numeric spelling and GLB padding.
    const strings = /"(?:\\.|[^"\\])*"/g
    function token(value: string) {
      const match = strings.exec(text)
      if (!match || JSON.parse(match[0]) !== value) throw Error('Unexpected JSON key order in ' + file)
      return match.index + 1
    }
    function visit(value: unknown, path: string) {
      if (typeof value === 'string') {
        const index = token(value)
        if (!paths.test(path)) return
        if (!/^[a-f0-9]{64}$/.test(value)) throw Error('Invalid stamp ' + file + ' ' + path)
        const offset = start + Buffer.byteLength(text.slice(0, index))
        bytes.fill(48, offset, offset + 64)
        stamps[path] = value
      } else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
          if (!Array.isArray(value)) token(key)
          visit(child, path ? path + '.' + key : key)
        }
      }
    }
    visit(record, '')
  }
  return { digest: hash(bytes), stamps }
}

export function bakes(directory: string) {
  const digests: Record<string, string> = {}
  const stamps: Record<string, Record<string, string>> = {}
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
  for (const entry of files) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
      .slice(directory.length + 1)
      .replaceAll('\\', '/')
    if (!/\/(built|textures|models|sounds)\//.test(path)) continue
    const { digest, stamps: values } = bake(path, readFileSync(join(directory, path)))
    digests[path] = digest
    if (Object.keys(values).length) stamps[path] = values
  }
  if (!Object.values(stamps).some((values) => values.lightHash3D)) throw Error('No light bakes')
  return { digests, stamps }
}
