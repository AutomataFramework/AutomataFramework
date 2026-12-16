// Old versus new (`build`, "Old code and today's behavior"): `old-flow.ts` is `flow.ts` as it was before step 10a,
// copied whole (less its import). The flow moved onto core's state machine must answer every run the same way.
// Intended differences: none.
import { expect, test } from 'bun:test'
import { type State, random } from '@automataframework/core'
import starterFlow from '../../../../create-automata/template/public/screens/flow.json' with { type: 'json' }
import { type Flow, flowSchema } from '../../../src/features/formats/formats.ts'
import { createFlow } from '../../../src/features/flow/flow.ts'
import testGameFlow from '../../fixtures/test-game/public/screens/flow.json' with { type: 'json' }
import { createFlow as createOldFlow } from './old-flow.ts'

/** A splash that moves on by itself, a question, and a way back. */
const asking: Flow = flowSchema.parse({
  format: 1,
  id: 'flow',
  kind: 'flow',
  start: 'splash',
  screens: {
    splash: { screen: 'splash', after: 2000, skipAfter: 500, on: { skip: 'menu', timeout: 'menu' } },
    menu: { screen: 'menu', on: { 'new-game': 'play', settings: 'settings', quit: { ask: 'askQuit', yes: 'bye' } } },
    play: { hud: 'hud', on: { pause: 'pause', win: 'win', lose: { ask: 'askGiveUp', yes: 'menu' } } },
    pause: {
      screen: 'pause',
      on: { resume: 'play', back: 'play', settings: 'settings', 'main-menu': { ask: 'askMainMenu', yes: 'menu' } },
    },
    settings: { screen: 'settings', on: { back: { ask: 'askLeave', yes: 'menu' } } },
    win: { screen: 'win', on: { retry: 'play', 'main-menu': 'menu' } },
    bye: { screen: 'bye', on: {} },
  },
})

/** A loop of screens, one that goes to itself, a second splash, and a link to a state the flow does not have. */
const looping: Flow = flowSchema.parse({
  format: 1,
  id: 'flow',
  kind: 'flow',
  start: 'a',
  screens: {
    a: { screen: 'a', on: { next: 'b', again: 'a', splash: 'wait' } },
    b: { screen: 'b', on: { next: 'c', back: 'a', play: 'play' } },
    c: { screen: 'c', on: { next: 'a', lost: 'nowhere', ask: { ask: 'askLoop', yes: 'b' } } },
    wait: { screen: 'wait', after: 1000, on: { timeout: 'c', skip: 'b' } },
    play: { play: true, on: { pause: 'c', win: 'a' } },
  },
})

const builtIn = ['skip', 'timeout', 'new-game', 'continue', 'pause', 'resume', 'win', 'lose', 'retry', 'back']
const flows: [string, Flow][] = [
  ['the test game', flowSchema.parse(testGameFlow)],
  ['the starter', flowSchema.parse(starterFlow)],
  ['a question and a splash', asking],
  ['a loop', looping],
]

/** Every event and state name the flow says, the built-in events, both answers and one name nobody uses. */
function words(flow: Flow): { events: string[]; names: string[] } {
  const events = new Set([...builtIn, 'ask-yes', 'ask-no', 'unheard'])
  const names = new Set([flow.start, 'unheard'])
  for (const [name, state] of Object.entries(flow.screens)) {
    names.add(name)
    for (const [event, target] of Object.entries(state.on)) {
      events.add(event)
      names.add(typeof target === 'string' ? target : target.yes)
    }
  }
  return { events: [...events], names: [...names] }
}

/** Both machines driven by one seeded run; what each says after every step, as text. */
function run(flow: Flow, seed: number): { old: string[]; now: string[] } {
  const dice = { seed } as State<unknown>
  const pick = <Item>(list: Item[]): Item => list[Math.floor(random(dice) * list.length)] as Item
  const { events, names } = words(flow)
  const startPlaying = random(dice) < 0.3
  const old = createOldFlow(flow, { startPlaying })
  const now = createFlow(flow, { startPlaying })
  const said: { old: string[]; now: string[] } = { old: [], now: [] }
  const tell = (into: string[], machine: typeof old, answer: unknown): void => {
    const handles = events.filter((event) => machine.handles(event))
    into.push(JSON.stringify({ answer, place: machine.place(), depth: machine.depth(), handles }))
  }
  tell(said.old, old, 'start')
  tell(said.now, now, 'start')
  for (let step = 0; step < 40; step++) {
    const roll = random(dice)
    if (roll < 0.85) {
      const event = pick(events)
      tell(said.old, old, old.send(event))
      tell(said.now, now, now.send(event))
    } else if (roll < 0.95) {
      const name = pick(names)
      tell(said.old, old, old.to(name))
      tell(said.now, now, now.to(name))
    } else {
      tell(said.old, old, old.play())
      tell(said.now, now, now.play())
    }
  }
  return said
}

for (const [title, flow] of flows)
  test(`17: the flow on the state machine answers 2,000 seeded runs over ${title} as before`, () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const { old, now } = run(flow, seed)
      expect({ seed, said: now }).toEqual({ seed, said: old })
    }
  })
