import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import room from '../../../../3d/tests/fixtures/cutscene/scene.json' with { type: 'json' }
import tour from '../../../../3d/tests/fixtures/cutscene/steps.json' with { type: 'json' }

test('CUT-18 automata check prints missing scene names and competing camera calls', async () => {
  const root = templateGame()
  try {
    const modules = join(root, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dir, '../../../../3d'), join(modules, '3d'), 'dir')
    const top = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(top, 'utf8'))
    manifest.extensions = ['talk', 'paths', 'sequences']
    for (const file of [room, tour]) {
      const path = 'content/' + file.id + '.json'
      manifest.content.push({ id: file.id, kind: file.kind, path })
      writeFileSync(join(root, 'public', path), JSON.stringify(file, null, 2))
    }
    writeFileSync(top, JSON.stringify(manifest))
    const valid = await cli(root, ['check'])
    expect(valid.code, valid.said).toBe(0)
    const steps = [...tour.steps, { type: 'together', steps: [tour.steps[0], tour.steps[5]] }]
    const text = JSON.stringify({ ...tour, steps }, null, 2)
      .replace('"track"', '"trak"')
      .replace('"balcony"', '"balcny"')
      .replace('"mark"', '"mrk"')
    writeFileSync(join(root, 'public/content/tour.json'), text)
    const result = await cli(root, ['check'])
    expect(result.code).toBe(1)
    for (const word of ['tour.json', 'trak', 'track', 'balcny', 'balcony', 'mrk', 'mark', 'together'])
      expect(result.said).toContain(word)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
