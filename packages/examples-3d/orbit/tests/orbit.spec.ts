import { test } from '@playwright/test'
import { journey, options } from '../../camera/browser.ts'
test.use(options)
test('RST-13, RST-34, RST-67, RST-68 walk past props in orbit', async ({ page }, info) => journey('orbit', page, info))
test('RST-13, RST-34 walk past trees on WebGPU in orbit', async ({ page }, info) =>
  journey('orbit', page, info, 'webgpu'))
