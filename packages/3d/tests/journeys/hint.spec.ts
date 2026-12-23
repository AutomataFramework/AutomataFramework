import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { devices, expect, test } from '@playwright/test'
import { bundle } from '../../../../tests/lib/bundle.ts'
import { buildGame, gameDir, serve } from '../../../shell/tests/lib/test-game.ts'
import { open, frames } from '../../../shell/tests/lib/fixture.ts'

let built: Promise<string> | undefined
const renderer = () => (built ??= bundle(join(import.meta.dirname, '../../src/index.ts')))
const entry = `
import { hint, marker } from '@automataframework/core'
import { startGame } from '@automataframework/shell'
import { createAudio } from '@automataframework/core/browser'
window.checkSound = async () => {
  const audio = createAudio()
  audio.mute(true)
  await audio.load('bell', await (await fetch('/sounds/point.wav')).arrayBuffer())
  const heard = audio.play('bell', { mark: 'bell', position3D, loop: true },
    { position2D: { x: 2000, y: 0 }, width: 640, facing: 1 })
  audio.stop('bell')
  return heard
}
const position3D = { x: 0, y: 0, z: 0 }
let drawing
window.eye = 0
startGame({
  init: () => ({}),
  update(state, _inputs, simulation) {
    hint(simulation, { label: 'open', at: position3D, hold: 0.5, box: { width: 1, height: 1 } })
    marker(simulation, { kind: 'goal', position3D })
    return state
  },
  draw() {
    const x = window.eye
    drawing.camera3D({ position3D: { x, y: 0, z: Math.abs(x) > 2 ? -5 : 5 },
      target3D: { x, y: 0, z: -10 }, fieldOfView: 90 })
    drawing.drawBox3D({ position3D, color: '#ff854c' })
  }
}, { stage: async options => {
  drawing = await import(/* @vite-ignore */ '/renderer.js')
  const stage = await drawing.openStage3D()(options)
  window.before = stage.project3D(position3D)
  window.hintStage = stage
  return stage
} })
`

declare global {
  interface Window {
    checkSound(): Promise<import('@automataframework/core').Heard | undefined>
    eye: number
    before: import('../../src/index.ts').Projected3D
    hintStage: import('../../src/index.ts').Stage3D
  }
}

let root: string
let server: Awaited<ReturnType<typeof serve>>
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'hint-'))
  for (const file of ['index.html', 'messages', 'public'])
    cpSync(join(gameDir, file), join(root, file), { recursive: true })
  mkdirSync(join(root, 'src'))
  writeFileSync(join(root, 'src/main.ts'), entry)
  const out = join(root, 'dist')
  await buildGame(root, out)
  writeFileSync(join(out, 'renderer.js'), await renderer())
  server = await serve(out)
})
test.afterAll(async () => {
  await server?.close()
  if (root) rmSync(root, { recursive: true, force: true })
})

for (const [name, profile] of [
  ['phone', { ...devices['Pixel 5'], viewport: { width: 360, height: 640 }, browserName: 'chromium' }],
  ['tablet', { ...devices['iPad (gen 7)'], browserName: 'webkit' }],
  [
    'computer',
    {
      isMobile: false,
      hasTouch: false,
      deviceScaleFactor: 1,
      viewport: { width: 1280, height: 720 },
      browserName: 'chromium',
    },
  ],
] as const)
  test.describe(name, () => {
    test('3D-35 and 3D-36 the box moves under its marker and keeps its action behind the camera', async ({
      playwright,
    }, info) => {
      const { browserName, ...options } = profile
      const browser = await playwright[browserName].launch(
        browserName === 'chromium' && process.env.AUTOMATA_CHROMIUM
          ? { executablePath: process.env.AUTOMATA_CHROMIUM }
          : {},
      )
      try {
        const page = await browser.newPage(options)
        await open(page, server.url)
        await page.evaluate(() => {
          window['__automata'].send('skip')
          window['__automata'].send('new-game')
        })
        const marker = page.locator('.action-hints .marker.lit')
        const button = page.locator('.action-hints .bar .act.lit')
        await expect(button).toBeVisible()
        expect(await page.evaluate(() => window.before)).toEqual({ x: 320, y: 180, visible: false })
        async function move(eye: number) {
          await page.evaluate((x) => {
            window.eye = x
          }, eye)
          await frames(page, 5)
          await expect(button).toBeInViewport()
          await expect(button.locator('.ringed circle[stroke-dashoffset]')).toHaveAttribute('stroke-dashoffset', '44')
        }
        async function check(eye: number) {
          await move(eye)
          await expect(marker).toBeVisible()
          const error = await marker.evaluate((node, x) => {
            const rect = node.getBoundingClientRect()
            const { origin, scale } = window.hintStage.view()
            const parent = window.hintStage.canvas.parentElement!.getBoundingClientRect()
            return Math.hypot(
              rect.left + rect.width / 2 - parent.left - origin[0] - (320 - 36 * x) * scale,
              rect.top + rect.height / 2 - parent.top - origin[1] - 180 * scale,
            )
          }, eye)
          expect(error).toBeLessThanOrEqual(1)
        }
        await check(-2)
        await check(2)
        await page.screenshot({ path: info.outputPath('hint.png') })
        const { width, height } = page.viewportSize()!
        await page.setViewportSize({ width: height, height: width })
        await check(-1)
        await page.screenshot({ path: info.outputPath('turned.png') })
        await page.setViewportSize({ width, height })
        await move(10)
        await expect(marker).toHaveCount(0)
        const goal = page.locator('.goal-mark')
        await expect(goal.locator('.direction')).toBeVisible()
        const gap = await goal.evaluate((node) => {
          const { uncovered } = window['__automata'].view()
          const start = window.hintStage.toPage({ x: uncovered.left, y: uncovered.top })
          const left = Math.max(start.x, node.parentElement!.getBoundingClientRect().left)
          return node.getBoundingClientRect().left - left
        })
        expect(gap).toBeCloseTo(8, 0)
        const heard = await page.evaluate(() => window.checkSound())
        expect(heard).toMatchObject({ pan: 0, gain: 1, near: false, position3D: { x: 0, y: 0, z: 0 } })
        expect(heard?.facing).toBeUndefined()
      } finally {
        await browser.close()
      }
    })
  })
