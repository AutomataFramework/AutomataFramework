import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { compileBlueprint3D, expression3D, shapes3D } from '../src/index.ts'
const box = { kind: 'box', size3D: [1, 1, 1], material: 'wood', tag: 'structural' }
const blueprint = (...body: unknown[]) => ({ id: 'posts', parameters: {}, body })
const read = (text: string) => expression3D(text)({ span: 5 })
test('expressions respect precedence, lazy branches and the numeric vocabulary', () => {
  expect(read('span >= 5 ? clamp(2+3*4,0,10) : 1/0')).toBe(10)
  expect(read('min(abs(-2),max(1,round(1.7))) + floor(.9) - ceil(.1)')).toBe(1)
  for (const text of ['span.x', 'constructor', 'span()', '1 / 0', '1+', '1 2', 'a=1', 'abs(2,3)', '1'.repeat(1025)])
    expect(() => read(text)).toThrow()
})
test('blocks keep local names and compose translated kits by material and tag', () => {
  const child = {
    id: 'peg',
    parameters: { width: { min: 1, neutral: 2, max: 3 } },
    body: [{ ...box, size3D: ['width', 1, 1] }],
  }
  const use = { kind: 'use', kit: 'peg', position3D: ['i * gap', 'side', 0], parameters: { width: 'gap' } }
  const row = blueprint(
    { kind: 'let', name: 'gap', value: 'span / 2' },
    {
      kind: 'if',
      condition: 'gap > 1',
      body: [
        {
          kind: 'repeat',
          name: 'i',
          count: 2,
          body: [{ kind: 'forEach', name: 'side', values: [-1, 1], body: [use] }],
        },
      ],
      else: [box],
    },
    { ...box, material: 'iron', tag: 'detail' },
    { ...box, tag: 'detail' },
  )
  const groups = compileBlueprint3D(row, 4, {}, [child])
  expect(groups.map((g) => g.material)).toEqual(['wood', 'iron'])
  expect(groups[0]!.parts.map((p) => [p.first, p.tag])).toEqual([
    [0, 'structural'],
    [36, 'structural'],
    [72, 'structural'],
    [108, 'structural'],
    [144, 'detail'],
  ])
  expect(groups[0]!.positions.slice(108 * 3, 108 * 3 + 3)).toEqual([1, 1.5, -0.5])
  expect(compileBlueprint3D(row, 2)[0]!.parts).toHaveLength(2)
  expect(() => compileBlueprint3D(child, 2, { width: 4 })).toThrow(/limits/)
  expect(() => compileBlueprint3D(child, 2, { height: 1 })).toThrow(/Unknown/)
})
test('invalid dimensions, unknown fields, recursion and unbounded repeats fail closed', () => {
  for (const node of [
    { ...box, typo: true },
    { ...box, segments: 3 },
    { ...box, kind: 'lathe', profile: [1, 0, 1] },
    { ...box, size3D: [0, 1, 1] },
    { kind: 'use', kit: 'posts' },
    { kind: 'use', kit: 'absent' },
    { kind: 'repeat', name: 'i', count: 1025, body: [] },
    { kind: 'repeat', name: 'i', count: 1024, body: [{ kind: 'repeat', name: 'j', count: 1024, body: [] }] },
  ])
    expect(() => compileBlueprint3D(blueprint(node), 1)).toThrow()
})
const sample = blueprint(...shapes3D.map((kind) => ({ ...box, kind, size3D: ['span', 2, 1] })))
test('the same blueprint writes identical geometry in Node and Bun', () => {
  const code = `import {sourceHook} from './scripts/source-3d.ts'
 await sourceHook()
 const {compileBlueprint3D}=await import('./packages/build-3d/src/index.ts')
 process.stdout.write(JSON.stringify(compileBlueprint3D(${JSON.stringify(sample)},3)))`
  expect(execFileSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8' })).toBe(
    JSON.stringify(compileBlueprint3D(sample, 3)),
  )
})
for (const kind of shapes3D)
  test(kind + ' closes every edge with opposite winding and keeps metre UVs', () => {
    const { positions, normals, uv } = compileBlueprint3D(blueprint({ ...box, kind, size3D: [3, 2, 1] }), 3)[0]!
    const edges = new Set<string>()
    let volume = 0
    for (let i = 0; i < positions.length / 3; i++) {
      const j = i % 3 === 2 ? i - 2 : i + 1
      const a = positions.slice(3 * i, 3 * i + 3),
        b = positions.slice(3 * j, 3 * j + 3)
      const reverse = b.join() + '>' + a.join()
      const edge = a.join() + '>' + b.join()
      expect(edges.has(edge)).toBe(false)
      if (!edges.delete(reverse)) edges.add(edge)
      const length = Math.hypot(...a.map((v, k) => v - b[k]!))
      expect(Math.hypot(uv[2 * i]! - uv[2 * j]!, uv[2 * i + 1]! - uv[2 * j + 1]!)).toBeCloseTo(length, 8)
      const n = normals.slice(i * 3, i * 3 + 3)
      expect(Math.hypot(...n)).toBeCloseTo(1, 9)
      if (i % 3 === 0) {
        const [x, y, z] = a as [number, number, number]
        const [dx, dy, dz] = b.map((v, k) => v - a[k]!) as [number, number, number]
        const [u, v, w] = positions.slice(i * 3 + 6, i * 3 + 9).map((value, k) => value - a[k]!) as [
          number,
          number,
          number,
        ]
        const cross = [dy * w - dz * v, dz * u - dx * w, dx * v - dy * u]
        expect(cross.reduce((sum, value, k) => sum + value * n[k]!, 0)).toBeGreaterThan(0)
        volume += x * cross[0]! + y * cross[1]! + z * cross[2]!
      }
    }
    expect(edges.size).toBe(0)
    expect(volume).toBeGreaterThan(0)
  })
