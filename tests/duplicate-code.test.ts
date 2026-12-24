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
    '030ad4ce8faeb11c': [2, 'A-22 link3D'],
    '3116f8d3753036a8': [2, 'A-22 attach shader'],
    '8a6383977d95c723': [2, 'A-22 framebuffer'],
    afff30ae18b8ea11: [2, 'A-22 attach texture'],
    ff78e57e330a8b27: [2, 'A-22 unpackDepth3D'],
    '906d0209f91d2499': [2, 'A-22 readTexture3D'],
    ea99998dc1bc6413: [2, 'A-22 glRead3D'],
    de89f416f7f64926: [2, 'A-22 memory'],
    '5bb0aa6cda3a15a8': [2, 'A-22 mip3D'],
    f3512d75db5992cb: [2, 'A-22 vertex attributes'],
    caeba3c8fe769c61: [2, 'A-22a splatLod3D'],
    '576614dd4f5245f7': [2, 'A-22a modelColumn'],
    cf8d10de5fd3ca28: [2, 'A-22a origin3D'],
    df84c2a967c63f0b: [2, 'A-14 room save validation on both sides of the protocol'],
    'wgsl/fragment': [16, 'Independent fragment entry points'],
    'glsl/illuminate': [2, 'A-22 shared lights'],
    'wgsl/illuminate': [2, 'A-22 shared lights'],
    'wgsl/surface': [2, 'A-22 material adapters'],
    'glsl/slope': [4, 'A-22 splat projection and pond waves'],
    'wgsl/slope': [3, 'A-22 splat projection'],
    'glsl/skinMatrix': [3, 'A-22 shared skin'],
    'wgsl/skinMatrix': [3, 'A-22 shared skin'],
    'glsl/lighting': [2, 'A-22a figure lights'],
    'wgsl/lighting': [2, 'A-22a figure lights'],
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
