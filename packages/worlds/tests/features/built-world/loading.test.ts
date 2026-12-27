import { coarseBakeProfile } from '../../../../world-builder/src/environment/build.ts'
import { test, expect } from 'bun:test'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAssetServer, createLoadBoundary, createRollbackSession, type Game } from '@automataframework/core'
import { buildEnvironment } from '../../../../world-builder/src/index.ts'
import plan from '../../../../../docs/examples/sectors3D.json' with { type: 'json' }
import { crossPortal, environmentLoader, loadEnvironment } from '../../../src/index.ts'

const portal = {
  id: 'gate',
  position3D: { x: 0, y: 0, z: 0 },
  size3D: { x: 1, y: 2, z: 1 },
  from: 'outside',
  to: { environment: plan.id, sector: plan.start, portal: 'return' },
}
const game: Game<{ sector: string }> = {
  init: () => ({ sector: 'outside' }),
  update(state, _inputs, simulation) {
    if (state.tick === 1) state.game.sector = crossPortal(simulation, portal)
    return state
  },
}
test('a portal loads the baked world atomically and opposite read orders give equal hashes', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'portal-'))
  const root = join(cwd, 'public')
  try {
    mkdirSync(root)
    writeFileSync(
      join(root, 'automata.json'),
      JSON.stringify({ content: [{ kind: plan.kind, id: plan.id, path: 'plan.json' }] }),
    )
    writeFileSync(join(root, 'plan.json'), JSON.stringify(plan))
    expect(buildEnvironment(cwd, plan.id, coarseBakeProfile).ok).toBe(true)
    async function run(reverse: boolean) {
      const gate = Promise.withResolvers<void>()
      const begun = Promise.withResolvers<void>()
      const shown = Promise.withResolvers<void>()
      let active = 'outside'
      const assets = createAssetServer({
        read: async (path) => {
          if (path.endsWith(reverse ? 'shell.glb' : 'world.json')) {
            begun.resolve()
            await gate.promise
          }
          return readFileSync(join(root, path))
        },
      })
      const loads = createLoadBoundary(
        environmentLoader(assets, ({ world, built }) => {
          expect(world.bodies.length).toBeGreaterThan(0)
          expect(world.map.places.has(plan.start)).toBe(true)
          expect(world.sectors.length).toBe(plan.sectors.length)
          expect(built.meshes.length).toBeGreaterThan(0)
          active = world.id
          shown.resolve()
        }),
      )
      const session = createRollbackSession(game, { players: 1, seed: 9 }, { place: 0, loads })
      const step = () => session.advance(() => ({ down: [], sticks: {} }))
      try {
        step()
        step()
        await begun.promise
        for (let frame = 0; frame < 10; frame++) step()
        expect(session.play().end.tick).toBe(2)
        expect(active).toBe('outside')
        gate.resolve()
        await shown.promise
        step()
        expect(active).toBe(plan.id)
        expect(session.play().end.tick).toBe(3)
        const bad = createAssetServer({
          read: async (path) => {
            if (path.endsWith('light.bin')) throw Error('missing light')
            return readFileSync(join(root, path))
          },
        })
        await expect(
          loadEnvironment(bad, plan.id).then(({ world }) => {
            active = world.id + '-changed'
          }),
        ).rejects.toThrow('missing light')
        expect(active).toBe(plan.id)
        bad.destroy()
        return session.play()
      } finally {
        loads.reset()
        session.context.destroy()
        assets.destroy()
      }
    }
    expect(await run(true)).toEqual(await run(false))
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)
