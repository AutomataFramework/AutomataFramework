import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { cli, templateGame } from '../../lib/tools.ts'

test('RST-90 a pack can navigate, evaluate, take a picture and close its page', async () => {
  const cwd = templateGame()
  try {
    const modules = join(cwd, 'node_modules')
    const folder = join(modules, '@automataframework/build-3d/dist')
    mkdirSync(folder, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../node_modules/zod'), join(modules, 'zod'))
    writeFileSync(
      join(folder, 'index.js'),
      `import { z } from 'zod'
      export const commands3D = [{
        name: 'inspect', tool: 'inspect_frames', summary: 'Inspect a page.', input: z.object({}),
        async run(input, io) {
          const page = await io.browser()
          try {
            await page.goto('data:text/html,<title>Yard</title>')
            const title = await page.evaluate(() => document.title)
            const bytes = await page.screenshot()
            io.say(title + ' ' + String.fromCharCode(...bytes.slice(1, 4)))
            return { ok: true, value: null }
          } finally {
            await page.close()
          }
        },
      }]`,
    )
    expect(await cli(cwd, ['inspect'], process.env)).toEqual({ code: 0, said: 'Yard PNG' })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
