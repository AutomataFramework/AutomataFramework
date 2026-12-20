import { expect, test } from 'bun:test'
import { type Bindings, mouseButtons, mouseSticks } from '@automataframework/core'
import {
  addKey,
  bindKey,
  bindMouse,
  bindPad,
  bindReport,
  canTake,
  createStickWatch,
  keyName,
  mouseInput,
  mouseWord,
  padName,
  resetAction,
  allTap,
  setTapFor,
  setTap,
  stickWayWord,
} from '../../../src/features/remap/remap.ts'
import { shellLanguages } from '../../../src/features/languages/languages.ts'
import { createWords } from '../../../src/features/words/words.ts'
import { createPadReader } from '../../../src/features/remap/pad.ts'

const two = [
  { keys: { jump: ['Space'], fire: ['KeyF'] }, pad: { jump: ['button:0'], fire: ['button:2'] }, tap: [] },
  { keys: { jump: ['KeyQ'], fire: ['KeyE'] }, pad: { jump: ['button:0'], fire: ['button:2'] }, tap: [] },
]

const buttons = {
  actions: [
    { id: 'jump', label: 'Jump', kind: 'button' as const, keys: ['Space'], pad: ['button:0'] },
    { id: 'fire', label: 'Fire', kind: 'button' as const, keys: ['KeyF'], pad: ['button:2'] },
  ],
  defaults: two,
}

test('a remap onto a key or pad button another action has swaps them, and leaves player 2 alone', () => {
  const next = bindKey(two, 0, 'jump', 'KeyF', buttons)
  expect(next[0]?.keys).toEqual({ jump: ['KeyF'], fire: ['Space'] })
  expect(next[1]).toBe(two[1])
  expect(bindPad(two, 0, 'fire', 'button:0')[0]?.pad).toEqual({ jump: ['button:2'], fire: ['button:0'] })
  // A key nobody has is simply taken, and nothing else moves.
  expect(bindKey(two, 0, 'jump', 'KeyJ', buttons)[0]?.keys).toEqual({ jump: ['KeyJ'], fire: ['KeyF'] })
})

const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
const stickGame = {
  actions: [
    { id: 'move', label: 'Move', kind: 'stick' as const, keys: arrows, pad: [] },
    { id: 'change', label: 'Change colour', kind: 'button' as const, keys: ['Space'], pad: [] },
  ],
  defaults: [{ keys: { move: arrows, change: ['Space'] }, pad: {}, tap: [] }],
}

test("a button given a stick's arrow swaps: the stick gets the button's old key in that place, the rest stay", () => {
  const swapped = bindKey(stickGame.defaults, 0, 'change', 'ArrowLeft', stickGame)
  expect(swapped[0]?.keys).toEqual({ move: ['Space', 'ArrowRight', 'ArrowUp', 'ArrowDown'], change: ['ArrowLeft'] })
  // Once no button has the arrow, it goes back to its place on the stick.
  expect(bindKey(swapped, 0, 'change', 'KeyJ', stickGame)[0]?.keys).toEqual({ move: arrows, change: ['KeyJ'] })
  // A button with no key that takes an arrow leaves that place empty until the arrow is free again.
  const none = [{ keys: { move: arrows, change: [] }, pad: {}, tap: [] }]
  const empty = bindKey(none, 0, 'change', 'ArrowUp', stickGame)
  expect(empty[0]?.keys.move).toEqual(['ArrowLeft', 'ArrowRight', '', 'ArrowDown'])
  expect(bindKey(empty, 0, 'change', 'KeyJ', stickGame)[0]?.keys.move).toEqual(arrows)
  // Two swaps in a row, then a key nobody has: every arrow goes back, however the places were shuffled.
  const twice = bindKey(swapped, 0, 'change', 'ArrowRight', stickGame)
  expect(twice[0]?.keys.move).toEqual(['Space', 'ArrowLeft', 'ArrowUp', 'ArrowDown'])
  expect(bindKey(twice, 0, 'change', 'KeyJ', stickGame)[0]?.keys.move).toEqual(arrows)
})

test('Escape and Tab stay the shell keys; key caps read as people say them', () => {
  expect(canTake('Escape')).toBe(false)
  expect(canTake('Tab')).toBe(false)
  expect(canTake('KeyJ')).toBe(true)
  expect([keyName('KeyJ'), keyName('Digit4'), keyName('ArrowUp'), keyName('Space')]).toEqual(['J', '4', '↑', 'Space'])
  expect(padName('button:0')).toBe('Pad 1')
})

for (const language of shellLanguages) {
  test(`left and right modifiers have the same key cap in ${language} remap messages`, async () => {
    const pack = (await import(`../../../messages/${language}.json`)).default as Record<string, string>
    const words = createWords(
      { shell: {} },
      () => language,
      () => pack,
    )
    for (const [modifier, label] of Object.entries({ Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', Meta: 'Meta' })) {
      for (const side of ['Left', 'Right']) {
        const input = keyName(`${modifier}${side}`)
        expect(words.word('nowOn', { action: 'Run', input })).toBe(
          pack.nowOn!.replace('{action}', 'Run').replace('{input}', label),
        )
      }
    }
  })
}

test('tap instead of hold sets only the actions that allow it, for every player', () => {
  const actions = [
    { id: 'jump', label: 'jump', kind: 'button' as const, keys: [], pad: [], canTap: true },
    { id: 'fire', label: 'fire', kind: 'button' as const, keys: [], pad: [] },
  ]
  expect(allTap([], actions)).toBe(false)
  expect(allTap(two, [])).toBe(false)
  const one = setTapFor(two, 'jump', true, 1)
  expect(one.map((own) => own.tap)).toEqual([[], ['jump']])
  expect(allTap(one, actions)).toBe(false)
  const both = setTapFor(one, 'jump', true, 0)
  expect(allTap(both, actions)).toBe(true)
  expect(setTapFor(both, 'jump', false, 0)).toEqual(one)
  expect(two.map((own) => own.tap)).toEqual([[], []])
  expect(setTap(two, actions, true).map((b) => b.tap)).toEqual([['jump'], ['jump']])
  expect(setTap(two, actions, false).map((b) => b.tap)).toEqual([[], []])
})

test('a pad press on the screens counts once, when it starts, and the stick works as the d-pad', () => {
  const pad = { connected: true, index: 0, buttons: [] as { pressed: boolean }[], axes: [0, 0] }
  const set = (pressed: number[], axes = [0, 0]): void => {
    pad.buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) }))
    pad.axes = axes
  }
  const reader = createPadReader(() => [pad as unknown as Gamepad])
  set([13])
  expect(reader.poll().commands).toEqual(['down'])
  expect(reader.poll().commands).toEqual([])
  set([], [0, -0.9])
  expect(reader.poll().commands).toEqual(['up'])
  set([0])
  expect(reader.poll()).toEqual({ commands: ['press'], button: 0 })
  // A button with no command still says which it is (for a new key); 3 (Y) became a replay's camera in step 8.
  set([7])
  expect(reader.poll()).toEqual({ commands: [], button: 7 })
  // Step 8: X and Y save a replay's video and picture.
  set([2])
  expect(reader.poll()).toEqual({ commands: ['video'], button: 2 })
  set([3])
  expect(reader.poll()).toEqual({ commands: ['picture'], button: 3 })
  // Step 8: the shoulder buttons change a replay's speed.
  set([4])
  expect(reader.poll()).toEqual({ commands: ['slower'], button: 4 })
  set([5])
  expect(reader.poll()).toEqual({ commands: ['faster'], button: 5 })
  expect(createPadReader(() => [null]).poll()).toEqual({ commands: [], button: undefined })
})

test('a held d-pad or stick on the screens repeats after 0.8 s, every 0.05 s; a button never repeats', () => {
  const pad = { connected: true, index: 0, buttons: [] as { pressed: boolean }[], axes: [0, 0, 0, 0] }
  const set = (pressed: number[], axes = [0, 0, 0, 0]): void => {
    pad.buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) }))
    pad.axes = axes
  }
  let now = 0
  const reader = createPadReader(
    () => [pad as unknown as Gamepad],
    () => now,
  )
  const commandsAt = (time: number): string[] => {
    now = time
    return reader.poll().commands
  }
  set([13])
  expect(commandsAt(0)).toEqual(['down'])
  expect(commandsAt(400)).toEqual([])
  expect(commandsAt(800)).toEqual(['down'])
  expect(commandsAt(820)).toEqual([])
  expect(commandsAt(850)).toEqual(['down'])
  // From the d-pad to the stick, still down: the same hold goes on.
  set([], [0, 0.9, 0, 0])
  expect(commandsAt(900)).toEqual(['down'])
  set([])
  expect(commandsAt(950)).toEqual([])
  expect(commandsAt(2000)).toEqual([])
  set([0])
  expect(commandsAt(2100)).toEqual(['press'])
  expect(commandsAt(4000)).toEqual([])
  // A pad that goes away lets go of everything it held.
  set([12])
  expect(commandsAt(5000)).toEqual(['up'])
  pad.connected = false
  expect(commandsAt(6000)).toEqual([])
  pad.connected = true
  expect(commandsAt(6010)).toEqual(['up'])
  expect(commandsAt(6500)).toEqual([])
})

test('a direction held into a new screen, or in play, waits the whole delay again before it repeats', () => {
  const pad = { connected: true, index: 0, buttons: [] as { pressed: boolean }[], axes: [0, 0.9, 0, 0] }
  let now = 0
  const reader = createPadReader(
    () => [pad as unknown as Gamepad],
    () => now,
  )
  const commandsAt = (time: number): string[] => {
    now = time
    return reader.poll().commands
  }
  expect(commandsAt(0)).toEqual(['down'])
  // In play the stick walks: the navigator rests the repeat each frame, so it never comes due.
  for (const time of [500, 1000, 1500]) {
    now = time
    reader.rest()
    expect(commandsAt(time)).toEqual([])
  }
  // The pause screen opens with the stick still down: nothing moves for a whole wait.
  expect(commandsAt(1520)).toEqual([])
  expect(commandsAt(2200)).toEqual([])
  expect(commandsAt(2300)).toEqual(['down'])
})

test('a pad without the standard layout scrolls nothing: its fourth axis may be a trigger at rest', () => {
  const pad = { connected: true, index: 0, mapping: '', buttons: [], axes: [0, 0, 0, 1] }
  let now = 0
  const reader = createPadReader(
    () => [pad as unknown as Gamepad],
    () => now,
  )
  reader.scroll()
  now = 100
  expect(reader.scroll()).toBe(0)
})

test('the right stick scrolls a long list, further the harder it is pushed; a resting stick does not', () => {
  const pad = {
    connected: true,
    index: 0,
    mapping: 'standard',
    buttons: [] as { pressed: boolean }[],
    axes: [0, 0, 0, 1],
  }
  let now = 0
  const reader = createPadReader(
    () => [pad as unknown as Gamepad],
    () => now,
  )
  const scrollAt = (time: number, down: number): number => {
    now = time
    pad.axes = [0, 0, 0, down]
    return reader.scroll()
  }
  expect(scrollAt(0, 1)).toBe(0)
  expect(scrollAt(100, 1)).toBe(80)
  expect(scrollAt(200, -0.5)).toBe(-40)
  // A stick that drifts a little at rest scrolls nothing.
  expect(scrollAt(300, 0.2)).toBe(0)
  // A long gap (a hidden page) never jumps the list: a tenth of a second at most.
  expect(scrollAt(5000, 1)).toBe(80)
  expect(createPadReader(() => [null]).scroll()).toBe(0)
})

test('a mouse remap puts the action on that click or scroll, swapped with the other action', () => {
  const withMouse = two.map((own) => ({ ...own, mouse: { jump: ['click:right'], fire: [] } }))
  const next = bindMouse(withMouse, 0, 'fire', 'click:right')
  expect(next[0]?.mouse).toEqual({ jump: [], fire: ['click:right'] })
  expect(next[1]).toBe(withMouse[1])
  // When the action had a click of its own, the other action gets it: a swap.
  const both = two.map((own) => ({ ...own, mouse: { jump: ['click:right'], fire: ['click:left'] } }))
  expect(bindMouse(both, 0, 'fire', 'click:right')[0]?.mouse).toEqual({ jump: ['click:left'], fire: ['click:right'] })
  // Bindings kept from before the mouse get a mouse list for the action.
  expect(bindMouse(two, 0, 'jump', 'scroll:up')[0]?.mouse).toEqual({ jump: ['scroll:up'] })
})

test('a mouse press or a scroll while remapping is named as the input it gives', () => {
  expect(mouseInput({ type: 'pointerdown', button: 2, ctrlKey: false })).toBe('click:right')
  expect(mouseInput({ type: 'pointerdown', button: 0, ctrlKey: true })).toBe('click:right')
  expect(mouseInput({ type: 'pointerdown', button: 1, ctrlKey: false })).toBe('click:middle')
  expect(mouseInput({ type: 'pointerdown', button: 4, ctrlKey: false })).toBeUndefined()
  expect(mouseInput({ type: 'wheel', deltaX: 2, deltaY: -30, ctrlKey: false })).toBe('scroll:up')
  expect(mouseInput({ type: 'wheel', deltaX: 40, deltaY: 5, ctrlKey: false })).toBe('scroll:right')
  expect(mouseInput({ type: 'wheel', deltaX: 0, deltaY: -5, ctrlKey: true })).toBe('pinch:out')
  expect(mouseInput({ type: 'wheel', deltaX: 0, deltaY: 0, ctrlKey: false })).toBeUndefined()
})

test('every mouse input has a name in words', () => {
  for (const id of [...mouseButtons, ...mouseSticks]) expect(mouseWord(id)).toMatch(/^[a-z][A-Za-z]+$/)
})

// Step 4: three keys per action, adding a key, putting one action back, stick ways in words, and the rest rule.

const three = {
  actions: [
    { id: 'move', label: 'move', kind: 'stick' as const, keys: arrows, pad: ['stick:left'] },
    { id: 'jump', label: 'jump', kind: 'button' as const, keys: ['Space'], pad: ['button:0'], canTap: true },
    { id: 'fire', label: 'fire', kind: 'button' as const, keys: ['KeyF', 'KeyG'], pad: ['button:2'] },
    { id: 'idle', label: 'idle', kind: 'button' as const, keys: [], pad: [] },
  ],
  defaults: [
    {
      keys: { move: arrows, jump: ['Space'], fire: ['KeyF', 'KeyG'], idle: [] },
      pad: { move: ['stick:left'], jump: ['button:0'], fire: ['button:2'], idle: [] },
      mouse: { move: [], jump: ['click:right'], fire: [], idle: [] },
      tap: [],
    },
  ] as Bindings[],
}

test('a key put in a place takes that place alone; the others stay', () => {
  const next = bindKey(three.defaults, 0, 'fire', 'KeyH', three, 1)
  expect(next[0]?.keys.fire).toEqual(['KeyF', 'KeyH'])
  // A key the action already has, pressed for another of its places, changes nothing: no key is lost (I3).
  expect(bindKey(next, 0, 'fire', 'KeyH', three, 0)).toBe(next)
  expect(bindReport(next[0]!.keys, 'fire', 'KeyH')).toEqual({ word: 'leftAsItWas' })
  // A key another action has in that place is a swap, place for place.
  expect(bindKey(three.defaults, 0, 'fire', 'Space', three, 1)[0]?.keys).toMatchObject({
    jump: ['KeyG'],
    fire: ['KeyF', 'Space'],
  })
})

test('an added key is taken when nobody has it, moves over when its action has another, and is refused when it is the only one', () => {
  const added = addKey(three.defaults, 0, 'jump', 'KeyJ', three)
  expect(added.bindings[0]?.keys.jump).toEqual(['Space', 'KeyJ'])
  expect(added.report).toEqual({ word: 'nowOn', action: 'jump', input: 'KeyJ' })
  const moved = addKey(three.defaults, 0, 'jump', 'KeyG', three)
  expect(moved.bindings[0]?.keys).toMatchObject({ jump: ['Space', 'KeyG'], fire: ['KeyF'] })
  const refused = addKey(three.defaults, 0, 'fire', 'Space', three)
  expect(refused.bindings).toBe(three.defaults)
  expect(refused.report).toEqual({ word: 'onlyKey', action: 'fire', other: 'jump', input: 'Space' })
  // A stick's place is the only key for that way.
  expect(addKey(three.defaults, 0, 'jump', 'ArrowUp', three).report).toEqual({
    word: 'onlyKey',
    action: 'jump',
    other: 'move',
    input: 'ArrowUp',
  })
  // Three keys at most.
  const full = addKey(addKey(added.bindings, 0, 'jump', 'KeyK', three).bindings, 0, 'jump', 'KeyL', three)
  expect(full.bindings[0]?.keys.jump).toEqual(['Space', 'KeyJ', 'KeyK'])
  expect(full.report.word).toBe('leftAsItWas')
})

test('a bind says a new input, or a swap with the other action', () => {
  expect(bindReport(three.defaults[0]!.keys, 'jump', 'KeyJ')).toEqual({ word: 'nowOn', action: 'jump', input: 'KeyJ' })
  expect(bindReport(three.defaults[0]!.keys, 'jump', 'KeyF')).toEqual({
    word: 'swapped',
    action: 'jump',
    other: 'fire',
  })
  expect(bindReport(three.defaults[0]!.keys, 'jump', 'Space')).toEqual({ word: 'leftAsItWas' })
})

test('putting one action back gives back its keys, pad, click and tap, and each action that had one takes its own back', () => {
  let changed = bindKey(three.defaults, 0, 'jump', 'KeyF', three)
  changed = bindPad(changed, 0, 'jump', 'button:2')
  changed = bindMouse(changed, 0, 'jump', 'click:left')
  changed = setTap(changed, three.actions, true)
  expect(changed[0]?.keys.fire).toEqual(['Space', 'KeyG'])
  const back = resetAction(changed, 0, 'jump', three.defaults)
  expect(back[0]).toEqual({ ...three.defaults[0]!, tap: [] })
  // An action with no keys at all is never given one.
  expect(resetAction(changed, 0, 'idle', three.defaults)[0]?.keys.idle).toEqual([])
})

test('a stick put back under a layout goes home to the layout keys', () => {
  const layout = [
    { ...three.defaults[0]!, keys: { ...three.defaults[0]!.keys, move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'] } },
  ]
  const game = { actions: three.actions, defaults: layout }
  const swapped = bindKey(layout, 0, 'jump', 'KeyA', game)
  expect(swapped[0]?.keys.move).toEqual(['Space', 'KeyD', 'KeyW', 'KeyS'])
  expect(bindKey(swapped, 0, 'jump', 'KeyJ', game)[0]?.keys.move).toEqual(['KeyA', 'KeyD', 'KeyW', 'KeyS'])
})

test("criterion 2: after 500 runs of binds, adds, resets and layouts no action with a key loses all of them, and no key is two actions'", () => {
  // A small fixed-seed generator: the same runs every time, no new library.
  let seed = 7
  const next = (n: number): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed % n
  }
  const keys = ['Space', 'KeyF', 'KeyG', 'KeyJ', 'KeyK', ...arrows]
  const layouts = [
    three.defaults,
    [{ ...three.defaults[0]!, keys: { ...three.defaults[0]!.keys, jump: ['KeyJ'], fire: ['KeyK', 'Space'] } }],
  ]
  for (let run = 0; run < 500; run += 1) {
    let defaults = three.defaults
    let all = three.defaults
    for (let move = 0; move < 30; move += 1) {
      // Binds and adds go to the two buttons with keys; a reset may be any of the three.
      const button = ['jump', 'fire', 'idle'][next(3)] as string
      const bound = button === 'idle' ? 'jump' : button
      const key = keys[next(keys.length)] as string
      const game = { actions: three.actions, defaults }
      const what = next(5)
      if (what === 0) all = bindKey(all, 0, bound, key, game, next(Math.max(1, all[0]!.keys[bound]!.length)))
      else if (what === 1) all = addKey(all, 0, bound, key, game).bindings
      else if (what === 2) all = resetAction(all, 0, button, defaults)
      else if (what === 3) all = structuredClone(defaults)
      else {
        defaults = layouts[next(2)] as typeof defaults
        all = structuredClone(defaults)
      }
      const held = Object.entries(all[0]!.keys)
      const used = held.flatMap(([, inputs]) => inputs.filter((one) => one !== ''))
      expect(new Set(used).size).toBe(used.length)
      for (const [action, inputs] of held) {
        if ((defaults[0]!.keys[action] ?? []).length === 0) expect(inputs).toEqual([])
        else expect(inputs.some((one) => one !== '')).toBe(true)
      }
    }
  }
})

test('a stick way reads in words, by its message name', () => {
  expect(['axis:0:-', 'axis:0:+', 'axis:1:-', 'axis:1:+', 'axis:2:-', 'axis:3:+'].map(stickWayWord)).toEqual([
    'leftStickLeft',
    'leftStickRight',
    'leftStickUp',
    'leftStickDown',
    'rightStickLeft',
    'rightStickDown',
  ])
  expect(stickWayWord('button:0')).toBeUndefined()
})

test('a firm push binds only after the stick has rested since the wait began; drift never does', () => {
  const watch = createStickWatch()
  // Held at 0.3: drift, never a push.
  watch.begin()
  for (let n = 0; n < 200; n += 1) expect(watch.feed([0, 0.3, 0, 0])).toBeUndefined()
  // From rest, a push to 0.6 binds that way.
  watch.begin()
  expect(watch.feed([0, 0, 0, 0])).toBeUndefined()
  expect(watch.feed([0, -0.6, 0, 0])).toBe('axis:1:-')
  // Already past 0.6 as the wait begins: nothing until it has come back to rest.
  watch.begin()
  expect(watch.feed([0.9, 0, 0, 0])).toBeUndefined()
  expect(watch.feed([0.9, 0, 0, 0])).toBeUndefined()
  expect(watch.feed([0.1, 0, 0, 0])).toBeUndefined()
  expect(watch.feed([0.7, 0, 0, 0])).toBe('axis:0:+')
})

test('while an action waits, a stick push gives no d-pad step, and none when the wait ends with it still pushed', () => {
  const pad = { connected: true, index: 0, buttons: [] as { pressed: boolean }[], axes: [0, 0, 0, 0] }
  let waiting = true
  const reader = createPadReader(
    () => [pad as unknown as Gamepad],
    () => 0,
    () => waiting,
  )
  pad.axes = [0, -0.9, 0, 0]
  expect(reader.poll().commands).toEqual([])
  waiting = false
  expect(reader.poll().commands).toEqual([])
  pad.axes = [0, 0, 0, 0]
  expect(reader.poll().commands).toEqual([])
  pad.axes = [0, -0.9, 0, 0]
  expect(reader.poll().commands).toEqual(['up'])
  // The reader also says where the sticks are, for the wait.
  expect(reader.axes()).toEqual([0, -0.9, 0, 0])
})
