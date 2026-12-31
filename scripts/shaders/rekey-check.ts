import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'

function inventory(path: string) {
  const files = statSync(path).isDirectory()
    ? readdirSync(path)
        .filter((file) => /^shaders.*\.snap$/.test(file))
        .map((file) => join(path, file))
    : [path]
  if (!files.length) throw Error('No shader snapshots in ' + path)
  const tuples = new Map<string, string[]>()
  for (const file of files) {
    const rows: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(rows)) throw Error('Expected an array in ' + file)
    for (const [index, line] of rows.entries()) {
      const label = basename(file) + '[' + index + ']'
      if (typeof line !== 'string') throw Error('Invalid shader in ' + label)
      const match = /^(webgpu|webgl2) \| (.+) \| ([a-f0-9]{64}(?: [a-f0-9]{64})?)$/.exec(line)
      // The original shaders.snap starts with raw GLSL and WGSL in compiler order.
      const source = line.startsWith('#version 300 es')
        ? 'webgl2'
        : /@(vertex|fragment|group|compute)\b/.test(line)
          ? 'webgpu'
          : undefined
      if (!match && !source) throw Error('Invalid shader in ' + label)
      const tuple = match ? match[1] + ' ' + match[3] : source + ' ' + createHash('sha256').update(line).digest('hex')
      const keys = tuples.get(tuple) ?? []
      keys.push(match ? match[2]! : label)
      tuples.set(tuple, keys)
    }
  }
  return tuples
}

export function changes(before: string, after: string) {
  const original = inventory(before)
  const current = inventory(after)
  const differences: string[] = []
  for (const tuple of new Set([...original.keys(), ...current.keys()])) {
    const left = original.get(tuple) ?? []
    const right = [...(current.get(tuple) ?? [])]
    if (left.length === right.length) continue
    const missing = []
    for (const key of left) {
      const index = right.indexOf(key)
      if (index < 0) missing.push(key)
      else right.splice(index, 1)
    }
    for (const key of missing) differences.push('- ' + key + ' | ' + tuple)
    for (const key of right) differences.push('+ ' + key + ' | ' + tuple)
  }
  return differences
}

if (import.meta.main) {
  const [before, after, extra] = process.argv.slice(2)
  if (!before || !after || extra) throw Error('Usage: node scripts/shaders/rekey-check.ts <before> <after>')
  const differences = changes(before, after)
  for (const line of differences) console.error(line)
  if (differences.length) process.exitCode = 1
}
