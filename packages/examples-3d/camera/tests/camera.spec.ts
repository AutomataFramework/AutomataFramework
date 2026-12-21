import { test } from '@playwright/test'
import { journey, options } from '../browser.ts'
test.use(options)
test('RST-13, RST-34, RST-67, RST-68 walk past props in camera', async ({ page }, info) =>
  journey('camera', page, info))
