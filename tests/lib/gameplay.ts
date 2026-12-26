import { expect } from 'bun:test'
import {
  createEngine,
  createRuleManager,
  createSimulation,
  effectorEntered,
  effectorLeft,
  findSubject,
  flagOf,
  gameTick,
  hashState,
  interacted,
  observe,
  placeSubject,
  position2D,
  restoreState,
  serialize,
  setEffector2D,
  setEffector3D,
  step,
  subjectName,
  takeHints,
  trait,
  type SharedKey,
} from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import { module3D, plainLook3D } from '@automataframework/3d'
import { createSequenceRunner, type SequenceData } from '../../packages/extensions/src/entries/sequences.ts'

const position3D = trait('position3D', { x: 0, y: 0, z: 0 })
const inside = { id: 'inside', type: 'inside', who: 'player', effector: 'gate' } as const
function sceneFile(deep: boolean) {
  const dimension = deep ? '3D' : '2D'
  const zone = (id: string, x: number) => ({
    id,
    [deep ? 'position3D' : 'position2D']: deep ? { x, y: 0, z: 0 } : { x, y: 0 },
    components: {
      ['effector' + dimension]: {
        id,
        shape: deep ? { sphere: 2 } : { circle: 2 },
        effect: 'trigger',
        strength: 0,
        affects: [],
        enabled: true,
      },
      ['interact' + dimension]: {
        reach: 2,
        options: [
          {
            id: 'pull',
            label: 'pull',
            holdTicks: 2,
            when: id === 'gate' ? [inside] : [],
            // oxlint-disable-next-line no-thenable -- rule actions
            then: [{ id: 'pulled', type: 'setFlag', name: 'pulled', value: true }],
          },
        ],
      },
    },
  })
  return { kind: 'scene' + dimension, format: deep ? 2 : 1, id: 'yard', objects: [zone('gate', 0), zone('other', 10)] }
}
export async function playZones(deep: boolean, yard?: SharedKey<unknown>) {
  const scene = sceneFile(deep)
  const file = {
    format: 1,
    id: 'play',
    name: 'Play',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    assets: [],
    content: [{ kind: scene.kind, id: scene.id, path: 'yard.json' }],
  }
  const read = async (path: string) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? file : scene))
  const manager = createRuleManager<SequenceData>()
  const director = createSequenceRunner(
    manager,
    ['entered', 'used'].map((id) => ({
      format: 3,
      kind: 'sequence',
      id,
      holdControls: false,
      steps: [{ type: 'wait', id: 'pause', ticks: 100 }],
    })),
  )
  for (const [trigger, id, filter] of [
    ['effectorEntered', 'entered', { effector: 'gate' }],
    ['interacted', 'used', { target: 'gate' }],
  ] as const)
    manager.addRule({
      id,
      trigger,
      filter: { who: 'player', ...filter },
      repeat: 'always',
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name: 'sequences.start', params: { id } }],
    })
  const visits: string[] = []
  const stage = deep ? module3D({ scene: 'yard', looks: [plainLook3D()] }) : module2D({ scene: 'yard' })
  const engine = createEngine().add(stage, director).traits(position3D)
  if (yard) engine.shared(yard)
  const { plan, content } = await engine
    .observers(
      observe(effectorEntered, (simulation, { effector, subject }) =>
        visits.push('in ' + effector + ' ' + findSubject(simulation, subject)?.key),
      ),
      observe(effectorLeft, (_simulation, { effector }) => visits.push('out ' + effector)),
      observe(interacted, (simulation, { target }) => {
        expect(flagOf(simulation.shared(director.state).memory, 'pulled')).toBe(true)
        visits.push('used ' + target)
      }),
    )
    .build({ read })
  using game = createSimulation(plan, content, { players: 1, seed: 7 })
  const place = (x: number) => (deep ? { x, y: 0, z: 0 } : { x, y: 0 })
  const spawn = (name: string) => game.spawn(subjectName({ name }), deep ? position3D : position2D)
  const guard = spawn('guard')
  if (!yard) spawn('player')
  placeSubject(game, 'player', place(10))
  const running = () => director.running(game).map((run) => run.id)
  const use = () => step(game, [{ down: ['use'], sticks: {} }])
  use()
  expect(takeHints(game)).toMatchObject([{ label: 'pull', lit: true, hold: 0.5 }])
  use()
  expect(running()).toEqual([])
  expect(visits).toContain('in gate entity:name:guard')
  expect(visits).toContain('used other')
  game.trigger(interacted, { target: 'gate', subject: guard, option: 'pull' })
  expect(running()).toEqual([])
  placeSubject(game, 'player', place(0))
  step(game, [])
  expect(running()).toEqual(['entered'])
  expect(visits.filter((line) => line.startsWith('in gate'))).toEqual([
    'in gate entity:name:guard',
    'in gate ' + (yard ? 'yard.player' : 'entity:name:player'),
  ])
  use()
  const saved = JSON.parse(JSON.stringify(serialize(game)))
  visits.length = 0
  use()
  expect(running()).toEqual(['entered', 'used'])
  expect(visits).toEqual(['used gate'])
  const hash = hashState(game)
  restoreState(saved, game)
  visits.length = 0
  use()
  expect(visits).toEqual(['used gate'])
  expect(hashState(game)).toBe(hash)
  const occupied = JSON.parse(JSON.stringify(serialize(game)))
  restoreState(occupied, game)
  visits.length = 0
  step(game, [])
  expect(visits).toEqual([])
  if (deep) setEffector3D(game, 'gate', { enabled: false })
  else setEffector2D(game, 'gate', { enabled: false })
  expect(manager.test(game.shared(director.state).memory, [inside], { view: game, tick: gameTick(game) })).toBe(false)
  step(game, [])
  expect(visits).toEqual(['out gate', 'out gate'])
}
