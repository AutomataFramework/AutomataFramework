import { expect, test } from '@playwright/test'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildFigure } from '../../../../scripts/preview.ts'
import type { Targets } from '@automataframework/3d'

type Actor = { clips3D?: { layers: { samples?: { clip: string; weight: number }[] }[] } }
type Browser = typeof globalThis & {
  __automata: { state(): { entities?: Actor[] } }
  __automata3D: { read(when: () => boolean): Promise<Targets> }
}

test('M4A.1x both figures blend a walk into a run on the route', async ({ page }, report) => {
  test.setTimeout(180000)
  using folder = mkdtempDisposableSync(join(tmpdir(), 'locomotion-'))
  await buildFigure(folder.path)
  await page.route('http://localhost/figure/**', (route) =>
    route.fulfill({ path: join(folder.path, new URL(route.request().url()).pathname.slice(8) || 'index.html') }),
  )
  await page.goto('http://localhost/figure/?motion=route')
  await page.getByRole('button', { name: /^(Tap|Click) to try$/ }).press('Enter')
  await page.getByRole('button', { name: 'Start', exact: true }).press('Enter')
  await page.waitForFunction(() => !!(globalThis as Browser)['__automata3D']?.read)

  async function capture(label: string, low: number, high: number) {
    const masks = await page.evaluate(
      async ([minimum, maximum]) => {
        const host = globalThis as Browser
        const { owner } = await host['__automata3D'].read(() => {
          const actors = host['__automata'].state().entities ?? []
          const active = actors.filter((actor) => {
            const weight = actor.clips3D?.layers[0]?.samples?.find((sample) => sample.clip === 'run')?.weight
            return weight !== undefined && weight >= minimum && weight <= maximum
          })
          return active.length === 8
        })
        return [2, 3].map((id) => Array.from(owner.keys()).filter((index) => owner[index] === id))
      },
      [low, high] as const,
    )
    await report.attach(label, { body: await page.screenshot(), contentType: 'image/png' })
    for (const mask of masks) expect(mask.length).toBeGreaterThan(100)
    return masks
  }
  const walk = await capture('walk', 0, 0.05)
  const blend = await capture('blend', 0.4, 0.6)
  const run = await capture('run', 0.95, 1)
  for (const side of [0, 1]) {
    expect(walk[side]).not.toEqual(blend[side])
    expect(blend[side]).not.toEqual(run[side])
  }
})
