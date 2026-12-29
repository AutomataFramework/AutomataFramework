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
import { sheetNode } from '../src/sheet/node.ts'
import { bones, figure, flag, skirt } from './panels.ts'

test('chessboard neighbours, Verlet acceleration, distance constraints and collider clearance', () => {
  execFileSync(process.execPath, [fileURLToPath(import.meta.resolve('./evaluate.ts'))], { stdio: 'inherit' })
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
