import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { rolldown } from 'rolldown'
import { openShaderPage } from '../../scripts/shaders/page.ts'

const build = await rolldown({ input: 'frame.ts', platform: 'browser', tsconfig: false })
const { output } = await build.generate({ format: 'esm', codeSplitting: false })
await build.close()

// The fast Linux job has system Chrome. The browser jobs install Playwright's own Chromium.
const chrome = '/usr/bin/google-chrome'
const executablePath = process.env.AUTOMATA_CHROMIUM ?? (existsSync(chrome) ? chrome : undefined)
const browser = await chromium.launch({
  ...(executablePath && { executablePath }),
  args: ['--disable-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await openShaderPage(page)
  const result = await page.evaluate(async (code) => {
    const file = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    const { frame } = await import(file)
    return frame()
  }, output[0].code)
  console.log(JSON.stringify(result))
} finally {
  await browser.close()
}
