import { expect, test, spyOn } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { newState } from '@automataframework/core'
import * as search from '@automataframework/extensions/paths'
import { worldQuery3D } from '@automataframework/physics'
import { worldQuestions3D } from '../../../src/index.ts'
import { setPortal3D } from '../../../src/play.ts'
import { inHarbour, paths, quay, yard, start } from '../../fixtures/harbour/game.ts'

test('PHY-72 the harbour answers ground, sight, sweep and sector questions', () =>
  inHarbour((game, own) => {
    const { blockers } = newState(game, start, own).game
    const ask = worldQuestions3D(worldQuery3D(own), paths, blockers)
    expect(ask.ground({ x: 2, y: 1, z: -3 }, 2)?.body).toBe('bench-north')
    expect(ask.ground({ x: 1, y: 1, z: -3 }, 2)).toMatchObject({ body: 'quay-floor', ground: 'stone' })
    const overlapping = worldQuestions3D(
      { ...worldQuery3D(own), areasAt: () => ['fog', 'gate', 'quay', 'yard'] },
      paths,
      blockers,
    )
    expect(overlapping.sectorAt(quay)).toBe('quay')
    expect(ask.sectorAt(quay)).toBe('quay')
    expect(ask.sectorAt(yard)).toBe('yard')
    const from = { x: 7.4, y: 0.6, z: -1 },
      to = { ...from, z: 1 }
    expect(ask.sectorAt({ ...from, z: 0 })).toBeNull()
    expect(ask.route(from, yard)).toBeNull()
    expect(ask.sight(from, to)?.body).toBe('gate')
    expect(ask.sweep(from, to, 0.1)?.body).toBe('gate')
    setPortal3D(own, blockers, 'gate', false)
    expect(ask.sight(from, to)).toBeNull()
  }))
test('PHY-73 the quay route uses the paths search through the gate', () =>
  inHarbour((game, own) => {
    const { blockers } = newState(game, start, own).game
    const ask = worldQuestions3D(worldQuery3D(own), paths, blockers)
    const spy = spyOn(search, 'findRoute')
    try {
      expect(ask.route(quay, yard)).toBeNull()
      setPortal3D(own, blockers, 'gate', false)
      expect(ask.route(quay, yard)).toEqual([paths.positions3D[0]!, paths.positions3D[2]!, paths.positions3D[1]!])
      expect(spy).toHaveBeenCalledTimes(2)
    } finally {
      spy.mockRestore()
    }
  }))
test('PHY-80 worlds leave ray and shape intersections to the query', () => {
  const cwd = resolve(import.meta.dir, '../../../src')
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd })) {
    const source = readFileSync(resolve(cwd, file), 'utf8')
    expect(source, file).not.toMatch(
      /\b(?:castRay\w*|castShape|intersect\w*|containsPoint|ray\w*3D|dot3D|rapier\w*|aabb)\b/i,
    )
    expect(source, file).not.toMatch(
      /\b\w+\.x\s*\*[^;\n]*\+[^;\n]*\.y\s*\*|\.radius\s*\+\s*\w+\.radius|\.size3D\.[xyz]\s*\/\s*2/,
    )
  }
})
