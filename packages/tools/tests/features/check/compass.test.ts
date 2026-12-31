import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function check(extensions: string[], map?: string) {
  const directory = templateGame()
  const root = join(directory, 'public')
  const path = join(root, 'automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  if (extensions.includes('maps')) {
    manifest.content.push({ id: 'town', kind: 'map', path: 'content/town.json' })
    manifest.assets.push({ id: 'plan', kind: 'image', path: 'plan.png' })
    writeFileSync(join(root, 'plan.png'), new Uint8Array([1]))
    writeFileSync(
      join(root, 'content/town.json'),
      JSON.stringify({
        format: 3,
        kind: 'map',
        id: 'town',
        picture: 'plan',
        bounds2D: { x: 0, y: 0, width: 640, height: 360 },
        places: [],
        legend: [],
      }),
    )
  }
  writeFileSync(path, JSON.stringify({ ...manifest, extensions }))
  const item = { type: 'compass', id: 'direction', where: 'top', map }
  const hud = { format: 2, id: 'hud', kind: 'hud', items: [item] }
  writeFileSync(join(root, 'screens/hud.json'), JSON.stringify(hud, null, 2))
  return cli(directory, ['check'])
}

test('CAM-57 check requires goals and lets a compass omit the map', async () => {
  expect((await check(['compass'])).said).toContain('"compass" needs "goals"')
  expect(await check(['goals', 'compass'])).toMatchObject({ code: 0 })
  expect((await check(['goals', 'compass'], 'missing')).said).toContain(
    'public/screens/hud.json, line 10: No map file named "missing" is listed.',
  )
})

test('CAM-57 check points to the compass map line when the id belongs to another kind', async () => {
  const extensions = ['goals', 'compass', 'life', 'levels', 'maps']
  expect(await check(extensions, 'town')).toMatchObject({ code: 0 })
  expect(await check(extensions, 'yard')).toEqual({
    code: 1,
    said: 'public/screens/hud.json, line 10: No map file named "yard" is listed. Set "map" to the id of a listed map file.',
  })
})
