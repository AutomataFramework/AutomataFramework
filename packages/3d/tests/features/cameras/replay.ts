import assert from 'node:assert/strict'
import {
  createRuleManager,
  createRuleMemory,
  defineGame,
  gameFromPlan,
  hashState,
  pauseScene,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  simulationOf,
  startScene,
  step,
  type RuleMemory,
  type Serialized,
} from '@automataframework/core'
import { cameraState3D } from '../../../src/camera-rig/rig.ts'
import { module3D, plainLook } from '../../../src/index.ts'
import { cameraRig3D, cameras3D, flyPhotoCamera, openPhotoCamera, type PhotoCamera } from '../../../src/scene.ts'
import { host, idle, point } from '../camera/play.ts'

export async function photoReplay(flight: boolean) {
  using own = await host({})
  const rules = createRuleManager()
  for (const trigger of ['open', 'close']) {
    rules.registerTrigger(trigger)
    rules.addRule({
      id: trigger,
      trigger,
      when: [],
      // oxlint-disable-next-line no-thenable -- a rule's then field holds actions, never a function.
      then: [{ type: 'custom', name: 'photo.' + trigger }],
    })
  }
  const events: [number, string][] = []
  const game = gameFromPlan(
    defineGame({
      modules: [module3D({ looks: [plainLook()] })],
      scenes: [
        {
          name: 'yard',
          update(simulation) {
            cameraRig3D(simulation, 'view')
          },
        },
        { name: 'menu' },
      ],
      start(_, simulation) {
        startScene(simulation, 'yard')
        startScene(simulation, 'menu')
        pauseScene(simulation, 'menu', true)
        return { memory: createRuleMemory() }
      },
      update({ memory }, simulation) {
        const tick = simulation.state.tick
        for (const name of ['open', 'close']) {
          if (!simulation.input.wasPressed(name)) continue
          rules.fire(simulation, memory, name, { tick })
          events.push([tick, name])
        }
      },
    }),
  )
  const record = recordPlay(game, { players: 1, seed: 13 }, undefined, own)
  const settings = cameras3D()
  const inputs = ['', 'open', '', '', 'close', ''].map((name) => [{ ...idle(), down: name ? [name] : [] }])
  let camera: PhotoCamera | undefined
  let saved: Serialized<{ memory: RuleMemory }> | undefined
  const hashes = inputs.map((input, index) => {
    const state = record.push(input)
    const simulation = simulationOf(own)!
    const active = index >= 1 && index < 4
    assert.deepEqual(
      simulation.state.scenes?.map((scene) => scene.paused),
      [active, true],
    )
    const rig = simulation.shared(cameraState3D).state.current!
    assert.equal(rig.mode, active ? 'photo' : 'fixed')
    if (flight && active) {
      camera ??= openPhotoCamera(rig)
      flyPhotoCamera(camera, { move: { x: 1, y: 0 }, rise: 1, look: { x: 1, y: 0 } }, 0.1, point(0), null, settings)
      assert.notDeepEqual(camera.pose, rig.pose)
    }
    if (index === 2) saved = structuredClone(serialize(state))
    return hashState(state)
  })
  const play = record.finish()
  const recorded = events.splice(0)
  assert.equal(replayPlay(game, play, own).same, true)
  assert.deepEqual(events, recorded)
  assert.ok(saved)
  const restored = restoreState(saved, own)
  assert.ok(restored.ok)
  for (const input of inputs.slice(3)) step(game, restored.state, input)
  assert.equal(hashState(restored.state), play.end.hash)
  return { hashes, recorded }
}
if (import.meta.main) console.log(JSON.stringify(await photoReplay(true)))
