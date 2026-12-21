import { test, expect } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import harbour from '../../examples-3d/world/public/content/harbour.json' with { type: 'json' }
import {
  auditAnatomy3D,
  buildEnvironment3D,
  coarseBakeProfile3D,
  checkBuiltEnvironment3D,
  compileBlueprint3D,
  compileSectors3D,
  kitLibrary3D,
  packAnatomy3D,
  decalSpans3D,
  measureSpan3D,
  surfaceSpans3D,
  type SectorsPlan3D,
} from '../src/index.ts'
function compile(plan: SectorsPlan3D) {
  const result = compileSectors3D(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return result.value
}
test('RST-28 opening frames follow both size and position', () => {
  const plan = structuredClone(example) as SectorsPlan3D
  plan.anatomy = [{ id: 'sash', kit: 'window-frame', on: 'opening:view' }]
  for (const [left, width, height] of [
    [4, 1.2, 1.5],
    [4.5, 2.7, 1.9],
  ] as const) {
    Object.assign(plan.openings[1]!, { a2D: [left, 6], b2D: [left + width, 6], height })
    const source = compile(plan)
    const { entries, bodies } = packAnatomy3D(source)
    expect(bodies).toHaveLength(0)
    const { positions } = entries[0]!.groups[0]!
    const xs = positions.filter((_, i) => i % 3 === 0),
      ys = positions.filter((_, i) => i % 3 === 1)
    expect(Math.min(...xs)).toBeCloseTo(left, 4)
    expect(Math.max(...xs)).toBeCloseTo(left + width, 4)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(height, 4)
    expect(measureSpan3D(source, 'opening:view').sill).toBe(1)
  }
})
test('RST-30 all kits close at minimum, neutral and maximum', () => {
  const kits = kitLibrary3D()
  expect(kits.length).toBeGreaterThanOrEqual(21)
  for (const kit of kits)
    for (const limit of ['min', 'neutral', 'max'] as const) {
      const values = Object.fromEntries(Object.entries(kit.parameters).map(([key, value]) => [key, value[limit]]))
      expect(auditAnatomy3D([{ id: kit.id, groups: compileBlueprint3D(kit, 2, values) }])).toEqual([])
    }
  const packed = packAnatomy3D(compile(harbour as SectorsPlan3D), { waymark: 'sign' })
  expect(packed.bodies.length).toBeGreaterThan(0)
  for (const body of packed.bodies)
    for (const shape of body.shapes) {
      expect(shape.points3D.length).toBeLessThanOrEqual(64)
      expect(shape.layer).toBe('world')
    }
})
const build = (...body: unknown[]) => compileBlueprint3D({ id: 'box', parameters: {}, body }, 2)
test('RST-30 planted surface defects name the entry', () => {
  const box = { kind: 'box', material: 'iron', tag: 'detail', size3D: [1, 1, 1] }
  const findings = (groups: ReturnType<typeof build>) => auditAnatomy3D([{ id: 'pier', groups }]).join(' ')
  expect(findings(build(box, box))).toMatch(/pier.*coplanar/)
  expect(findings(build(box, { ...box, position3D: [0.1, 0.2, 0.3] }))).toMatch(/pier.*overlapping/)
  expect(findings(build(box, { ...box, size3D: [0.25, 0.25, 0.25] }))).toMatch(/pier overlaps/)
  const broken = build(box)
  broken[0]!.parts[0]!.count -= 3
  broken[0]!.uv = broken[0]!.uv.map((x) => x * 2)
  expect(findings(broken)).toMatch(/pier has an open edge/)
  expect(findings(broken)).toMatch(/pier has UVs off texel density/)
})
test('rotated signs inherit the owner and clear the wall by two millimetres', () => {
  const plan = compile(example as SectorsPlan3D)
  const { owners } = surfaceSpans3D(plan)
  const sign = (plan.decals[0] = {
    id: 'exit',
    on: 'wall:yard-0',
    picture: 'arrow',
    at2D: [1, 1] as [number, number],
    size2D: [0.5, 0.25] as [number, number],
    turn: 30,
  })
  const draw = (type = 'sign') => decalSpans3D(plan, owners, { arrow: type })[0]!
  expect(draw().owner).toBe(owners['yard-0']!)
  expect(draw().points.every((p) => p.z === 0.002)).toBe(true)
  expect(() => draw('texture')).toThrow(/exit needs/)
  sign.on = 'floor:yard'
  expect(draw().points[0]!.y).toBe(0.002)
  sign.on = 'opening:door'
  expect(draw().owner).toBe(owners['yard-2']!)
  sign.on = 'wall:yard-2'
  sign.at2D = [6, 1]
  expect(() => draw()).toThrow(/covers opening door/)
  sign.at2D = [0, 0]
  expect(() => draw()).toThrow(/hangs off/)
})
test('Node and Bun write identical kit groups and harbour anatomy', () => {
  const source = `import {sourceHook} from './scripts/source-3d.ts'
 await sourceHook()
 const b=await import('./packages/build-3d/src/index.ts')
 const {readFileSync}=await import('node:fs')
 const plan=JSON.parse(readFileSync('packages/examples-3d/world/public/content/harbour.json','utf8'))
 const {createHash}=await import('node:crypto')
 const hash=createHash('sha256')
 for(const kit of b.kitLibrary3D())hash.update(JSON.stringify(b.compileBlueprint3D(kit,2)))
 console.log(hash.update(b.packAnatomy3D(b.compileSectors3D(plan).value,{waymark:"sign"}).anatomy).digest('hex'))`
  const run = (name: string) =>
    execFileSync(name, ['--input-type=module', '-e', source], {
      cwd: resolve(import.meta.dirname, '../../..'),
      encoding: 'utf8',
    })
  expect(run('node')).toBe(run('bun'))
}, 15000)
test('environment build audits local kits and invalidates geometry and light together', () => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'kit-build-'))
  try {
    const folder = resolve(cwd, 'public/content/kits')
    mkdirSync(folder, { recursive: true })
    const content = [{ id: 'yard', kind: 'sectors3D', path: 'content/yard.json' }]
    writeFileSync(resolve(cwd, 'public/automata.json'), JSON.stringify({ content }))
    const anatomy = [{ id: 'ridge', on: 'edge:yard/0', kit: 'cap' }]
    writeFileSync(resolve(cwd, 'public/content/yard.json'), JSON.stringify({ ...example, anatomy }))
    const save = (depth: number, repeat = false) => {
      const node = { kind: 'use', kit: 'curb', parameters: { depth } }
      writeFileSync(
        resolve(folder, 'cap.json'),
        JSON.stringify({ id: 'cap', parameters: {}, body: repeat ? [node, node] : [node] }),
      )
    }
    const run = () => buildEnvironment3D(cwd, 'yard', coarseBakeProfile3D)
    const output = (file: string) => readFileSync(resolve(cwd, 'public/built/yard', file))
    save(0.1)
    expect(run()).toEqual({ ok: true, value: ['yard'] })
    expect(run()).toEqual({ ok: true, value: [] })
    const initial = output('anatomy.glb'),
      light = output('light.bin')
    save(0.2)
    expect(checkBuiltEnvironment3D(cwd, content, coarseBakeProfile3D)).toHaveLength(1)
    expect(run().ok).toBe(true)
    expect(output('anatomy.glb')).not.toEqual(initial)
    expect(output('light.bin')).not.toEqual(light)
    const manifest = output('manifest.json')
    save(0.2, true)
    const result = run()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.problems[0]!.message).toContain('ridge')
    expect(output('manifest.json')).toEqual(manifest)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)
test('corner kits clear both pier walls and rest on the deck', () => {
  const kits = kitLibrary3D()
  for (const id of ['bollard', 'column', 'streetlight', 'downpipe']) {
    const kit = kits.find((item) => item.id === id)!
    for (const limit of ['min', 'neutral', 'max'] as const) {
      const plan = structuredClone(harbour) as SectorsPlan3D
      plan.anatomy = [
        { id: kit.id, kit: kit.id, on: 'corner:pier/1', parameters: { depth: kit.parameters.depth![limit] } },
      ]
      const { entries } = packAnatomy3D(compile(plan), { waymark: 'sign' })
      expect(auditAnatomy3D(entries)).toEqual([])
      const points = entries[0]!.groups.flatMap((group) => group.positions)
      const coordinate = (axis: number) => points.filter((_, i) => i % 3 === axis)
      expect(Math.max(...coordinate(0))).toBeLessThanOrEqual(17.98)
      expect(Math.min(...coordinate(0))).toBeGreaterThan(11)
      expect(Math.min(...coordinate(2))).toBeGreaterThanOrEqual(0.02)
      expect(Math.max(...coordinate(2))).toBeLessThan(10)
      expect(Math.min(...coordinate(1))).toBeCloseTo(0.8, 5)
    }
  }
})
