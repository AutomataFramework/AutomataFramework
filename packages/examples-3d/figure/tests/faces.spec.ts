import { test, expect } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { automataTemplates } from '@automataframework/base-figures'
import { expressions, type Expression } from '@automataframework/characters'
import { validateTemplate } from '@automataframework/characters/author'
import { firstUid } from '@automataframework/core'
import type { Targets } from '@automataframework/3d'
import { harbour, harbourModel } from '../../../characters/fixtures/harbour.ts'
import { buildFigure } from '../../../../scripts/preview.ts'
import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import type { portrait, Portrait } from '../src/portrait.ts'

type Gallery = typeof globalThis & {
  __automata3D: {
    rendererName3D(): string
    portrait: NonNullable<ReturnType<typeof portrait>>
    read(when: () => boolean): Promise<Targets>
  }
}

test.use({
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
let folder: string
const templates: Omit<Portrait, 'expression'>[] = [...automataTemplates, { id: 'keeper' }, { id: 'watchman' }]
test.beforeAll(async () => {
  test.setTimeout(150000)
  folder = mkdtempSync(join(tmpdir(), 'faces-'))
  await buildFigure(folder)
  const { third, body, splat } = harbour()
  const report = await validateTemplate(third, body)
  expect(report.problems).toEqual([])
  const { id, model } = third
  const file = join(folder, 'automata.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const path = 'figures/' + id + '.json'
  const asset = 'models/' + id + '.glb'
  const figure = id + '-splat'
  const uid = firstUid('figure3D', figure)
  manifest.content.push({ id: figure, uid, kind: 'figure3D', path })
  manifest.assets.push({ id: model, uid: firstUid('model3D', model), kind: 'model3D', role: 'figure', path: asset })
  writeFileSync(join(folder, asset), body)
  writeFileSync(join(folder, 'models/' + id + '.splat.glb'), harbourModel(readFileSync(join(folder, splat))))
  writeFileSync(
    join(folder, path),
    JSON.stringify({
      format: 2,
      kind: 'figure3D',
      id: figure,
      surface: 'splat',
      uid,
      model,
      rig: { names: 'humanoid', joints: { crown: 'head' } },
      clips: [],
    }),
  )
  writeFileSync(file, JSON.stringify(manifest))
  templates.push({ id, faceLandmarks: report.measured.faceLandmarks })
})
test.afterAll(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
})

for (const [device, viewport] of Object.entries({
  phone: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
}))
  test('M4A.1o seven expressions on three templates at ' + device + ' size', async ({ page }, info) => {
    test.setTimeout(300000)
    if (info.project.name === 'webkit-webgl2')
      await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.setViewportSize(viewport)
    await page.route('http://localhost/figure/**', (route) =>
      route.fulfill({ path: join(folder, new URL(route.request().url()).pathname.slice(8) || 'index.html') }),
    )
    await page.goto('http://localhost/figure/?expression=neutral')
    await page.getByRole('button', { name: /^(Tap|Click) to try$/ }).press('Enter')
    await page.getByRole('button', { name: 'Start', exact: true }).press('Enter')
    await page.waitForFunction(() => (globalThis as Gallery)['__automata3D']?.portrait.current())
    const backend = await page.evaluate(() => (globalThis as Gallery)['__automata3D'].rendererName3D())
    if (info.project.name === 'webkit-webgl2') expect(backend).toBe('webgl2')
    if (info.project.name === 'webkit-3d') expect(backend).toBe('webgpu')
    await expect(page.getByRole('button', { name: /^(Pair|View|Surface|Style)$/ })).toHaveCount(0)
    await expect(page.locator('.words-chip')).toHaveCount(0)
    // oxlint-disable no-await-in-loop -- A stage has one selected face. Read and capture it before selecting the next one.
    for (const { id, faceLandmarks } of templates) {
      const stills = new Set<string>()
      for (const expression of Object.keys(expressions) as Expression[]) {
        const visible = await page.evaluate(
          async (next: Portrait) => {
            const { portrait, read } = (globalThis as Gallery)['__automata3D']
            await portrait.select(next)
            const { owner } = await read(() => portrait.current() === next)
            return owner.includes(2) && !owner.includes(3)
          },
          { id, ...(faceLandmarks && { faceLandmarks }), expression },
        )
        expect(visible).toBe(true)
        const body = await page.screenshot()
        stills.add(body.toString('base64'))
        await info.attach([device, id, expression].join('-'), { body, contentType: 'image/png' })
      }
      expect(stills.size).toBe(7)
    }
  })
