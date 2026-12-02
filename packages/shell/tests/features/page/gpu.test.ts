import { expect, test } from 'bun:test'
import { softwareDrawing } from '../../../src/features/page/gpu.ts'

test('software drawing is named by its renderer; an unknown or hidden name counts as a graphics card', () => {
  expect(softwareDrawing('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe(true)
  expect(softwareDrawing('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true)
  expect(softwareDrawing('Microsoft Basic Render Driver')).toBe(true)
  expect(softwareDrawing('Software Rasterizer')).toBe(true)
  expect(softwareDrawing('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)')).toBe(false)
  expect(softwareDrawing('')).toBe(false)
  expect(softwareDrawing(undefined)).toBe(false)
})
