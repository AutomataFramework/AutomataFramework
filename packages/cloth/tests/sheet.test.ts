import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { expect, test } from 'bun:test'
import { WebGPURenderer, WGSLNodeBuilder, type ComputeNode, type Object3D } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import type { FrameView3D, LoweredPass, RenderNode } from '@automataframework/3d'
import { globalValues } from '../../core/src/render/owner/globals.ts'
import { makeBuffer } from '../../core/src/render/pictures/buffers.ts'
import { offlineShader } from '../../3d/tests/lib/offline-shader.ts'
import { withSheet } from '../../3d/src/shaders/shared/cloth.ts'
import { plainSplat } from '../../3d/src/shaders/plain/splat.ts'
import { plainMesh } from '../../3d/src/shaders/plain/mesh.ts'
import { rowResponse } from '../src/sheet-step/grade.ts'
import { sheetNode } from '../src/sheet/node.ts'
import { bones, figure, flag, skirt } from './panels.ts'

test('sheet constraints, collider clearance and wind deflection on compute and chains', () => {
  execFileSync(process.execPath, [fileURLToPath(import.meta.resolve('./evaluate.ts'))], { stdio: 'inherit' })
})

test('compute and fallback share a smooth response from the pin to the authored free edge', () => {
  const sheet = { ...skirt, stiffness: 0.9, damping: 0.05 }
  const near = rowResponse(sheet, 1, 8)
  const edge = rowResponse(sheet, 7, 8)
  expect(near.stiffness).toBeCloseTo(0.99446, 5)
  expect(near.damping).toBeCloseTo(0.14446, 5)
  expect(edge).toEqual({ stiffness: 0.9, damping: 0.05 })
  expect(rowResponse({ ...sheet, damping: 0.5 }, 0, 8).damping).toBe(1)
})

function fixture(api = 'webgpu', quality: 'low' | 'medium' = 'medium') {
  let node!: RenderNode, lowered!: () => readonly LoweredPass[]
  const calls: ComputeNode[][] = []
  let bytes = 0
  const owner = {
    gpu: { api },
    globalUniforms: globalValues(),
    renderer: { compute: (steps: ComputeNode[]) => calls.push(steps) },
    buffer(...args: Parameters<typeof makeBuffer> extends [...infer Args, unknown] ? Args : never) {
      const buffer = makeBuffer(...args, (released) => {
        bytes -= released.bytes
      })
      bytes += buffer.bytes
      return buffer
    },
  } as unknown as RenderOwner
  const sheets = sheetNode({
    addFigureNode(pass, read) {
      node = pass
      lowered = read
      return { owner, quality: () => quality, wind: () => ({ direction: 90, speed: 5 }) }
    },
  })
  const frame = { quality } as FrameView3D
  return { node, sheets, lowered, calls, bytes: () => bytes, run: () => node.update!(frame), frame }
}

function compile(step: ComputeNode) {
  const renderer = new WebGPURenderer({ canvas: { width: 1, height: 1 } as HTMLCanvasElement })
  Object.assign(renderer, { _bindings: undefined, hasFeature: () => false })
  Object.assign(renderer.backend, { renderer })
  const builder = new WGSLNodeBuilder(step as unknown as Object3D, renderer)
  const program = Object.assign(builder, { compute: step }) as unknown as { build(): void; computeShader: string }
  program.build()
  return program.computeShader
}

test('sheet dispatches integrate, four chessboard rounds and collision projection before vertex sampling', () => {
  const { node, sheets, run, calls, bytes } = fixture()
  const copy = figure(skirt)
  const panel = sheets.panel(copy, skirt)
  const ticks: number[] = []
  function draw(tick: number) {
    sheets.begin()
    panel(
      bones,
      tick,
      new Float32Array(60),
      (next) => {
        ticks.push(next)
        return 1
      },
      false,
      [],
    )
    run()
  }
  expect(node.compute).toBe('optional')
  draw(0)
  const held = bytes()
  expect(held).toBeGreaterThan(0)
  draw(0)
  draw(12)
  expect(ticks).toEqual([0, 9, 10, 11, 12])
  expect(calls).toHaveLength(5)
  const first = calls[0]!
  expect(first).toHaveLength(10)
  expect(first[0]).not.toBe(calls[1]![0])
  expect(first[0]).toBe(calls[2]![0])
  for (const step of new Set(first)) {
    expect(step.name).toBe('cloth.sheet-step')
    expect(compile(step)).toContain('@compute')
  }
  const binding = sheets.storage(copy)!
  for (const [base, geometry] of [
    [plainMesh, 'skinned'],
    [plainSplat, 'skinnedSplat'],
  ] as const) {
    const source = withSheet(base, binding)
    expect(withSheet(base, binding)).toBe(source)
    expect(withSheet(base)).toBe(base)
    const shader = offlineShader(source, false, ['CLOTH', 'SKINNED'], 4, geometry)
    expect(shader.vertex).toContain('var<storage, read>')
    expect(shader.fragment).not.toContain('var<storage')
    expect(offlineShader(base, false, ['CLOTH', 'SKINNED'], 4, geometry).vertex).not.toContain('var<storage')
  }
  expect(bytes()).toBe(held)
  node.destroy!()
  expect(bytes()).toBe(0)
})

test('a 32-row hanging sheet keeps a smooth chain through the hem without contact', () => {
  const sheet = { ...flag, rows: 32, pinned: 'top' } as const
  const { sheets } = fixture('webgl2')
  const copy = figure(sheet)
  const panel = sheets.panel(copy, sheet)
  const offsets = new Float32Array(copy.springs.length * 3)
  for (let tick = 0; tick < 30; tick++) {
    sheets.begin()
    panel(bones, tick, offsets, () => 12, false, [])
  }
  const height = (index: number) => copy.springs[index]!.position[1] + offsets[index * 3 + 1]!
  for (let i = sheet.columns; i < copy.springs.length; i++) {
    const parent = i - sheet.columns
    const drift = offsets[i * 3]! - offsets[parent * 3]!
    expect(drift).toBeGreaterThan(0)
    expect((Math.atan2(drift, height(parent) - height(i)) * 180) / Math.PI).toBeLessThan(35)
  }
})

test('four 32 by 32 sheets use storage and the fifth panel falls back to chains', () => {
  const { sheets, run, calls, lowered, node } = fixture()
  const large = { ...skirt, columns: 32, rows: 32 }
  for (let i = 0; i < 5; i++) {
    const sheet = i === 4 ? flag : large
    const copy = figure(sheet, i + 1)
    const count = sheets.panel(copy, sheet)(bones, 1, new Float32Array(3072), () => 1, false, [])
    expect(count).toBe(i === 4 ? flag.rows : 0)
    expect(!!sheets.storage(copy)).toBe(i !== 4)
  }
  run()
  expect(calls).toHaveLength(4)
  expect(calls[0]![0]!.count).toBe(1024)
  expect(lowered()).toMatchObject([
    { pass: 'cloth.sheet', from: 'flag', to: 'chains', reason: expect.stringContaining('5') },
  ])
  expect(() => sheets.panel(figure(large), { ...large, columns: 33 })).toThrow('skirt')
  node.destroy!()
})

for (const [api, quality, sheet] of [
  ['webgl2', 'medium', skirt],
  ['webgpu', 'low', flag],
] as const)
  test(api + ' ' + quality + ' names the lowered sheet and swings its free edge', () => {
    const { node, sheets, frame, lowered, bytes } = fixture(api, quality)
    expect(node.when!(frame)).toBe(quality !== 'low')
    const copy = figure(sheet)
    const draw = sheets.panel(copy, sheet)
    const offsets = new Float32Array(copy.springs.length * 3)
    for (let i = 0; i < 6; i++) {
      sheets.begin()
      expect(draw(bones, i, offsets, () => 8, false, [])).toBe(sheet === skirt ? sheet.columns : sheet.rows)
    }
    expect(bytes()).toBe(0)
    expect(sheets.storage(copy)).toBeUndefined()
    expect(lowered()).toMatchObject([{ pass: 'cloth.sheet', from: sheet.panel, to: 'chains' }])
    expect(offsets.slice(0, 3)).toEqual(new Float32Array(3))
    expect(offsets.slice(-3).some(Boolean)).toBe(true)
  })

test('draw order keeps each sheet simulation and a fifth sheet cannot evict an active one', () => {
  const { sheets, node, run, calls } = fixture()
  const figures = Array.from({ length: 5 }, (_, i) => figure(skirt, i + 1))
  const panels = figures.map((copy) => sheets.panel(copy, skirt))
  const draw = (i: number, tick: number) => panels[i]!(bones, tick, new Float32Array(60), () => 0, false, [])
  const bindings = () => figures.map((copy) => sheets.storage(copy))
  sheets.begin()
  draw(0, 0)
  draw(1, 0)
  run()
  const first = bindings()
  sheets.begin()
  draw(1, 2)
  draw(0, 2)
  run()
  expect(bindings()[0]).toBe(first[0])
  expect(bindings()[1]).toBe(first[1])
  expect(calls).toHaveLength(6)
  expect(calls[3]![0]).toBe(calls[1]![0])
  expect(calls[5]![0]).toBe(calls[0]![0])
  draw(2, 2)
  draw(3, 2)
  run()
  const full = bindings()
  sheets.begin()
  expect(draw(4, 3)).toBe(skirt.columns)
  for (const i of [3, 2, 1, 0]) {
    expect(draw(i, 3)).toBe(0)
    expect(bindings()[i]).toBe(full[i])
  }
  expect(bindings()[4]).toBeUndefined()
  run()
  sheets.begin()
  sheets.begin()
  expect(draw(4, 5)).toBe(0)
  expect(full).toContain(bindings()[4])
  node.destroy!()
})

test('release and reset discard simulation buffers and pending work but reuse storage bindings', () => {
  const { sheets, node, bytes, run, calls } = fixture()
  const copy = figure(skirt)
  const panel = sheets.panel(copy, skirt)
  const draw = () => panel(bones, 0, new Float32Array(60), () => 0, false, [])
  draw()
  const binding = sheets.storage(copy)!
  const pooled = binding.attribute.array.byteLength
  expect(bytes()).toBeGreaterThan(pooled)
  sheets.release(copy)
  expect(sheets.storage(copy)).toBeUndefined()
  expect(bytes()).toBe(pooled)
  draw()
  expect(sheets.storage(copy)).toBe(binding)
  run()
  expect(calls).toHaveLength(1)
  sheets.reset()
  expect(bytes()).toBe(pooled)
  draw()
  run()
  expect(calls).toHaveLength(2)
  node.destroy!()
  expect(bytes()).toBe(0)
})

function simulateFallback(stiffness: number, damping: number) {
  const { sheets } = fixture('webgl2')
  const panel = sheets.panel(figure(skirt), { ...skirt, stiffness, damping })
  const offsets = new Float32Array(60)
  for (let tick = 0; tick < 6; tick++) {
    sheets.begin()
    panel(bones, tick, offsets, () => 8, false, [])
  }
  return offsets
}

test('the first free row follows the same grade as a two-row panel with that edge response', () => {
  const graded = simulateFallback(skirt.stiffness, skirt.damping)
  const edge = rowResponse(skirt, 1, skirt.rows)
  const short = { ...skirt, rows: 2, ...edge }
  const { sheets } = fixture('webgl2')
  const panel = sheets.panel(figure(short), short)
  const offsets = new Float32Array(short.rows * short.columns * 3)
  for (let tick = 0; tick < 6; tick++) {
    sheets.begin()
    panel(bones, tick, offsets, () => 8, false, [])
  }
  expect(offsets.some(Boolean)).toBe(true)
  expect(graded.slice(0, offsets.length)).toEqual(offsets)
})

test('chain fallback limits stiffness and damping to the same range as compute', () => {
  expect(simulateFallback(-2, 3)).toEqual(simulateFallback(0, 1))
  expect(simulateFallback(3, -2)).toEqual(simulateFallback(1, 0))
})
