import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium3DLaunchOptions } from './chromium-3d.ts'

test('Linux uses SwiftShader ANGLE with Vulkan for WebGPU canvas sharing', () => {
  expect(chromium3DLaunchOptions('linux', '')).toEqual({
    args: [
      '--enable-unsafe-webgpu',
      '--enable-unsafe-swiftshader',
      '--enable-features=Vulkan',
      '--use-angle=swiftshader',
      '--use-vulkan=swiftshader',
      '--use-webgpu-adapter=swiftshader',
      '--disable-vulkan-surface',
    ],
  })
})

test('other platforms keep the existing SwiftShader launch arguments', () => {
  for (const platform of ['darwin', 'win32'] as const)
    expect(chromium3DLaunchOptions(platform, '').args).toEqual([
      '--enable-unsafe-webgpu',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ])
})

test('AUTOMATA_CHROMIUM overrides the bundled browser', () => {
  const previous = process.env.AUTOMATA_CHROMIUM
  try {
    process.env.AUTOMATA_CHROMIUM = '/custom/chromium'
    expect(chromium3DLaunchOptions().executablePath).toBe('/custom/chromium')
    delete process.env.AUTOMATA_CHROMIUM
    expect(chromium3DLaunchOptions()).not.toHaveProperty('executablePath')
  } finally {
    if (previous === undefined) delete process.env.AUTOMATA_CHROMIUM
    else process.env.AUTOMATA_CHROMIUM = previous
  }
})

test('browser specs share the 3D Chromium flags', () => {
  const packages = join(import.meta.dirname, '../../packages')
  const hardcoded = []
  const patterns = ['*/tests/**/*.spec.ts', 'examples-3d/*/tests/**/*.spec.ts']
  const paths = patterns.flatMap((pattern) =>
    Array.from(new Bun.Glob(pattern).scanSync(packages), (path) => path.replaceAll('\\', '/')),
  )
  // The 2D test enables WebGPU alone to check backend selection.
  const selection = '2d/tests/features/run/webgpu.spec.ts'
  expect(paths).toContain(selection)
  for (const path of paths) {
    if (path === selection) continue
    const source = readFileSync(join(packages, path), 'utf8')
    if (/--use-angle=swiftshader|--enable-unsafe-(swiftshader|webgpu)/.test(source)) hardcoded.push(path)
  }
  expect(hardcoded).toEqual([])
})
