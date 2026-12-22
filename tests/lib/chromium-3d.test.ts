import { expect, test } from 'bun:test'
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
