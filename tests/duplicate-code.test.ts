import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { parseSync, Visitor } from 'rolldown/utils'
import { createHash } from 'node:crypto'

function duplicates(files: Map<string, string>) {
  const groups = new Map<string, string[]>()
  function add(key: string, place: string) {
    const copies = groups.get(key) ?? []
    copies.push(place)
    groups.set(key, copies)
  }
  for (const [file, text] of files) {
    if (file.endsWith('.ts')) {
      const { program, errors } = parseSync(file, text)
      if (errors.length) throw Error(file)
      function record(node: { body?: { start: number; end: number } | null }) {
        if (!node.body) return
        const body = text.slice(node.body.start, node.body.end).replace(/\s/g, '')
        if (body.length > 90)
          add(
            createHash('sha256').update(body).digest('hex').slice(0, 16),
            file + ':' + text.slice(0, node.body.start).split('\n').length,
          )
      }
      new Visitor({ FunctionDeclaration: record, FunctionExpression: record, ArrowFunctionExpression: record }).visit(
        program,
      )
    }
    // A TSL function is found by its name, because two copies of one rarely have equal text.
    if (/(?:^|\/)shaders\//.test(file))
      for (const [, name] of text.matchAll(/^export (?:const|function) (\w+)/gm)) add('tsl/' + name, file)
    for (const match of text.matchAll(
      /\b(fn|void|float|[biu]?vec[234]|mat[234]|int|uint|bool)\s+(\w+)\s*\([^(){};]*\)\s*(?:->\s*[\w<>]+)?\s*\{/g,
    )) {
      if (match[2] !== 'main') add((match[1] === 'fn' ? 'wgsl' : 'glsl') + '/' + match[2], file)
    }
  }
  return [...groups].filter(([, copies]) => copies.length > 1)
}

test('repeated function bodies and shader definitions have a removal plan', () => {
  const files = new Map<string, string>()
  for (const file of new Bun.Glob('packages/*/src/**/*.{ts,glsl,wgsl}').scanSync('.'))
    files.set(file.replaceAll('\\', '/'), readFileSync(file, 'utf8'))
  const allowed: Record<string, [number, string]> = {
    '3d79aa1798880306': [2, 'GW-2 teamFile path rule shared across standalone create-automata and tools'],
    df84c2a967c63f0b: [2, 'A-14 room save validation on both sides of the protocol'],
  }
  for (const [key, copies] of duplicates(files)) {
    expect(copies.length, key + ' ' + copies.join(', ')).toBe(allowed[key]?.[0] ?? 0)
    delete allowed[key]
  }
  expect(allowed).toEqual({})
})

test('renaming a function or changing shader arguments does not hide a duplicate', () => {
  const body = 'return value + ' + 'value + '.repeat(20) + '1'
  const source = 'function a(){' + body + '}\nfunction b(){' + body.replaceAll(' ', '  ') + '}'
  const groups = duplicates(
    new Map([
      ['a.ts', source],
      ['b.wgsl', 'fn f(){} fn f(x:f32){}'],
      ['shaders/c.ts', 'export const curve = 1'],
      ['shaders/d.ts', 'export const curve = 2'],
    ]),
  )
  expect(groups.map(([, copies]) => copies.length)).toEqual([2, 2, 2])
})
