import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../../../tools/tests/lib/tools.ts'
import { catalog } from '../../../src/entries/catalog.ts'
import { compass } from '../../../src/entries/goals.ts'

test('CAM-57 check requires goals and a listed map for compass pins', async () => {
  expect(catalog).toContain(compass)
  expect(compass.needs).toEqual(['goals'])
  expect(compass.shows?.on).toContain('compass.turned')
  const directory = templateGame()
  const path = join(directory, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const check = async (extensions: string[]) => {
    writeFileSync(path, JSON.stringify({ ...manifest, extensions }))
    return cli(directory, ['check'])
  }
  expect((await check(['compass'])).said).toContain('"compass" needs "goals"')
  const hud = join(directory, 'public/screens/hud.json')
  const item = { type: 'compass', where: 'top' }
  const write = (map?: string) =>
    writeFileSync(hud, JSON.stringify({ format: 1, id: 'hud', kind: 'hud', items: [{ ...item, map }] }, null, 2))
  write()
  expect(await check(['goals', 'compass'])).toMatchObject({ code: 0 })
  write('level')
  const result = await check(['goals', 'compass'])
  expect(result.said).toContain('No map file named "level"')
  expect(result.code).not.toBe(0)
})
