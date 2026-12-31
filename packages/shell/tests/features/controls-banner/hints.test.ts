import { expect, test } from 'bun:test'
import {
  type Place,
  asksFirst,
  hintsFor,
  keyInput,
  layoutOf,
  placeOf,
  slideOf,
  slides,
} from '../../../src/hints/hints.ts'
import type { Screen } from '../../../src/formats/screen-schemas.ts'
import type { ControlRow, View } from '../../../src/host/host.ts'

/** The example's two actions: move on the arrows, the left stick and a scroll; paint on Space, A and a right click. */
const move: ControlRow = {
  id: 'move',
  label: 'move',
  keys: [],
  kind: 'stick',
  key: '',
  pad: 'stick:left',
  padInput: 'stick:left',
  mouse: 'scrollTwoFingers',
  canTap: false,
}
const paint: ControlRow = {
  id: 'paint',
  label: 'paint',
  keys: ['Space'],
  kind: 'button',
  key: 'Space',
  pad: 'Pad 1',
  padInput: 'button:0',
  mouse: 'clickRight',
  canTap: true,
}
const rows = [move, paint]

const screen = (items: Screen['items'], extra: Partial<Screen> = {}): View => ({
  kind: 'screen',
  screen: { format: 1, id: 'a-screen', kind: 'screen', items, ...extra } as Screen,
})
const button = { type: 'button', id: 'go', label: 'go', does: 'go' } as const
const slider = { type: 'slider', id: 'music', label: 'music', setting: 'music' } as const
const steps: Screen['items'][number] = {
  type: 'steps',
  id: 'size',
  label: 'textSize',
  setting: 'textSize',
  levels: ['a', 'b', 'c'],
}
const now = {
  capturing: null,
  dialog: false,
  startsInPlay: false,
  questionFirst: false,
  flowBack: false,
  canSkip: true,
  focus: 'other' as const,
  saving: false,
}

test('placeOf: play, a menu, a splash and a waiting remap', () => {
  expect(placeOf({ ...now, view: { kind: 'play' } })).toEqual({ kind: 'play' })
  expect(placeOf({ ...now, view: { kind: 'none' } })).toEqual({ kind: 'menu', back: false, focus: 'other' })
  expect(placeOf({ ...now, view: { kind: 'none' }, startsInPlay: true })).toEqual({ kind: 'play' })
  expect(placeOf({ ...now, view: screen([button], { layout: 'splash' }) })).toEqual({ kind: 'splash', skippable: true })
  // A splash that holds its skip (`skipAfter`) is a splash that cannot be skipped yet.
  expect(placeOf({ ...now, canSkip: false, view: screen([button], { layout: 'splash' }) })).toEqual({
    kind: 'splash',
    skippable: false,
  })
  expect(placeOf({ ...now, view: { kind: 'ask', word: 'askMainMenu' } })).toEqual({
    kind: 'menu',
    back: true,
    focus: 'other',
  })
  expect(placeOf({ ...now, view: { kind: 'play' }, dialog: true })).toEqual({
    kind: 'menu',
    back: true,
    focus: 'other',
  })
  expect(placeOf({ ...now, view: screen([button]), capturing: 'jump' })).toEqual({ kind: 'remap' })
})

// CB-p (step 7, criterion 12): before the first screen, a question that comes first is what the hint shows.
const seen = { languagePicked: true, flashSeen: true }
test('asksFirst: turn your screen sideways, pick your language and the flashing-lights warning each come first', () => {
  expect(asksFirst(seen, 2, {}, false)).toBe(false)
  expect(asksFirst(seen, 2, {}, true)).toBe(true)
  expect(asksFirst(seen, 2, { turnSideways: false }, true)).toBe(false)
  expect(asksFirst({ ...seen, languagePicked: false }, 2, {}, false)).toBe(true)
  expect(asksFirst({ ...seen, languagePicked: false }, 1, {}, false)).toBe(false)
  expect(asksFirst({ ...seen, flashSeen: false }, 2, {}, false)).toBe(true)
  expect(asksFirst({ ...seen, flashSeen: false }, 2, { flashingWarning: false }, false)).toBe(false)
})

test("placeOf: a game that starts in play shows a question's hints when a question comes first", () => {
  const before = { ...now, view: { kind: 'none' } as View, startsInPlay: true }
  expect(placeOf({ ...before, questionFirst: true })).toEqual({ kind: 'menu', back: false, focus: 'other' })
  expect(placeOf({ ...before, questionFirst: false })).toEqual({ kind: 'play' })
  expect(placeOf({ ...before, startsInPlay: false, questionFirst: true })).toEqual({
    kind: 'menu',
    back: false,
    focus: 'other',
  })
})

test('placeOf: Back where the screen has its own Back or the flow gives one; the focused part, and a replay', () => {
  // Steps are two buttons, reached with Move and pressed with Choose: no Change.
  expect(placeOf({ ...now, view: screen([button, steps]) })).toEqual({ kind: 'menu', back: false, focus: 'other' })
  // A slider on the screen with the focus elsewhere is no Change (criterion 16); a slider with the focus is.
  expect(placeOf({ ...now, view: screen([button, slider]) })).toEqual({ kind: 'menu', back: false, focus: 'other' })
  expect(placeOf({ ...now, view: screen([slider]), focus: 'slider' })).toEqual({
    kind: 'menu',
    back: false,
    focus: 'slider',
  })
  expect(placeOf({ ...now, view: { kind: 'replay' } })).toEqual({ kind: 'replay' })
  expect(placeOf({ ...now, view: { kind: 'replay' }, dialog: true }).kind).toBe('menu')
  expect(placeOf({ ...now, view: screen([button], { back: true }) })).toEqual({
    kind: 'menu',
    back: true,
    focus: 'other',
  })
  // The pause screen has no Back button, but its flow has a `back`.
  expect(placeOf({ ...now, view: screen([button]), flowBack: true })).toEqual({
    kind: 'menu',
    back: true,
    focus: 'other',
  })
})

test('slideOf: the slides are touch, then the pad, then keys and mouse; the keys and the mouse share one', () => {
  expect(slides).toEqual(['touch', 'pad', 'desk'])
  expect(slideOf('touch')).toBe('touch')
  expect(slideOf('pad')).toBe('pad')
  expect(slideOf('keys')).toBe('desk')
  expect(slideOf('mouse')).toBe('desk')
})

const play: Place = { kind: 'play' }
const menu = (back: boolean, focus: 'open' | 'closed' | 'slider' | 'other'): Place => ({ kind: 'menu', back, focus })

test('hints in play: the screen buttons on touch; each action and Pause on the pad and the keys', () => {
  const stick = { label: 'move', face: '◎' }
  const paintFace = { label: 'paint', face: 'P' }
  expect(hintsFor('touch', play, rows, [stick])).toEqual([{ ...stick, inputs: [] }])
  expect(hintsFor('touch', play, rows)).toEqual([{ label: 'hintScreenButtons', inputs: [] }])
  expect(hintsFor('touch', play, rows, [stick, paintFace])).toEqual([
    { ...stick, inputs: [] },
    { ...paintFace, inputs: [] },
  ])
  expect(hintsFor('pad', play, rows)).toEqual([
    { label: 'move', inputs: [{ picture: 'stick:left' }] },
    { label: 'paint', inputs: [{ picture: 'button:0' }] },
    { label: 'hintPause', inputs: [{ picture: 'button:9' }] },
  ])
  expect(hintsFor('desk', play, [{ ...move, key: '–' }])[0]?.inputs).toEqual([{ word: 'scrollTwoFingers' }])
  expect(hintsFor('desk', play, rows)).toEqual([
    { label: 'move', inputs: [{ word: 'arrows' }, { word: 'hintOr' }, { word: 'scrollTwoFingers' }] },
    { label: 'paint', inputs: [{ cap: 'Space' }, { word: 'hintOr' }, { word: 'clickRight' }] },
    { label: 'hintPause', inputs: [{ cap: 'Esc' }] },
  ])
})

test('hints on a menu: Move, then what the focused part does, then Back where there is one (criterion 16)', () => {
  expect(hintsFor('touch', menu(true, 'slider'), rows)).toEqual([{ label: 'hintTapAButton', inputs: [] }])
  expect(hintsFor('pad', menu(false, 'other'), rows)).toEqual([
    { label: 'hintMove', inputs: [{ picture: 'dpad' }] },
    { label: 'hintChoose', inputs: [{ picture: 'button:0' }] },
  ])
  expect(hintsFor('pad', menu(true, 'slider'), rows)).toEqual([
    { label: 'hintMove', inputs: [{ picture: 'dpad' }] },
    { label: 'hintChange', inputs: [{ picture: 'button:14' }, { picture: 'button:15' }] },
    { label: 'hintBack', inputs: [{ picture: 'button:1' }] },
  ])
  expect(hintsFor('desk', menu(true, 'slider'), rows)).toEqual([
    { label: 'hintMove', inputs: [{ cap: '↑' }, { cap: '↓' }] },
    { label: 'hintChange', inputs: [{ cap: '←' }, { cap: '→' }] },
    { label: 'hintBack', inputs: [{ cap: 'Esc' }] },
  ])
  expect(hintsFor('desk', menu(true, 'closed'), rows)[1]).toEqual({ label: 'hintOpen', inputs: [{ cap: 'Enter' }] })
  expect(hintsFor('pad', menu(true, 'open'), rows)[1]).toEqual({ label: 'close', inputs: [{ picture: 'button:0' }] })
  expect(hintsFor('desk', menu(false, 'other'), rows)).toEqual([
    { label: 'hintMove', inputs: [{ cap: '↑' }, { cap: '↓' }] },
    { label: 'hintChoose', inputs: [{ cap: 'Enter' }] },
  ])
})

test('hints in a replay: Tap a button on touch; play or pause, jump, speed and close on the pad and the keys', () => {
  const replay: Place = { kind: 'replay' }
  expect(hintsFor('touch', replay, rows)).toEqual([{ label: 'hintTapAButton', inputs: [] }])
  expect(hintsFor('pad', replay, rows)).toEqual([
    { label: 'hintPlayPause', inputs: [{ picture: 'button:0' }] },
    { label: 'hintJump', inputs: [{ picture: 'button:14' }, { picture: 'button:15' }] },
    { label: 'hintSpeed', inputs: [{ picture: 'button:4' }, { picture: 'button:5' }] },
    { label: 'close', inputs: [{ picture: 'button:1' }] },
  ])
  expect(hintsFor('desk', replay, rows)).toEqual([
    { label: 'hintPlayPause', inputs: [{ cap: 'Space' }] },
    { label: 'hintJump', inputs: [{ cap: '←' }, { cap: '→' }] },
    { label: 'hintSpeed', inputs: [{ cap: '↑' }, { cap: '↓' }] },
    { label: 'close', inputs: [{ cap: 'Esc' }] },
  ])
})

test('while a replay saves its video, only Stop: Esc on the keys, B on the pad, Tap a button on touch', () => {
  expect(placeOf({ ...now, view: { kind: 'replay' }, saving: true })).toEqual({ kind: 'saving' })
  // Off the replay, saving says nothing of where the player is.
  expect(placeOf({ ...now, view: { kind: 'play' }, saving: true })).toEqual({ kind: 'play' })
  const saving: Place = { kind: 'saving' }
  expect(hintsFor('touch', saving, rows)).toEqual([{ label: 'hintTapAButton', inputs: [] }])
  expect(hintsFor('pad', saving, rows)).toEqual([{ label: 'stopSaving', inputs: [{ picture: 'button:1' }] }])
  expect(hintsFor('desk', saving, rows)).toEqual([{ label: 'stopSaving', inputs: [{ cap: 'Esc' }] }])
})

test('hints on a splash and in a waiting remap', () => {
  const splash: Place = { kind: 'splash', skippable: true }
  const remap: Place = { kind: 'remap' }
  expect(hintsFor('touch', splash, rows)).toEqual([{ label: 'hintSkip', inputs: [{ word: 'tapAnywhere' }] }])
  expect(hintsFor('pad', splash, rows)).toEqual([{ label: 'hintSkip', inputs: [{ word: 'anyButton' }] }])
  expect(hintsFor('desk', splash, rows)).toEqual([{ label: 'hintSkip', inputs: [{ word: 'anyKey' }] }])
  // While it holds, no slide says Skip.
  for (const slide of ['touch', 'pad', 'desk'] as const)
    expect(hintsFor(slide, { kind: 'splash', skippable: false }, rows)).toEqual([])
  expect(hintsFor('touch', remap, rows)).toEqual([{ label: 'hintKeepKey', inputs: [{ word: 'tapItAgain' }] }])
  expect(hintsFor('pad', remap, rows)).toEqual([{ label: 'hintKeepKey', inputs: [{ picture: 'button:1' }] }])
  expect(hintsFor('desk', remap, rows)).toEqual([{ label: 'hintKeepKey', inputs: [{ cap: 'Esc' }] }])
})

test('after a swap, the rows come through word for word', () => {
  const swapped = { ...move, key: 'Left Space, right →, up ↑, down ↓' }
  expect(hintsFor('desk', play, [swapped])[0]).toEqual({
    label: 'move',
    inputs: [{ cap: 'Left Space, right →, up ↑, down ↓' }, { word: 'hintOr' }, { word: 'scrollTwoFingers' }],
  })
  expect(keyInput(move)).toEqual({ word: 'arrows' })
  expect(keyInput(swapped)).toEqual({ cap: 'Left Space, right →, up ↑, down ↓' })
  expect(keyInput(paint)).toEqual({ cap: 'Space' })
})

test('a game with no controls file shows the screen hint on touch and Pause on the pad and keys', () => {
  expect(hintsFor('touch', play, [])).toEqual([{ label: 'hintScreenButtons', inputs: [] }])
  expect(hintsFor('pad', play, [])).toEqual([{ label: 'hintPause', inputs: [{ picture: 'button:9' }] }])
  expect(hintsFor('desk', play, [])).toEqual([{ label: 'hintPause', inputs: [{ cap: 'Esc' }] }])
})

test('play omits unbound actions only on the slide without a binding', () => {
  const drag = { ...move, label: 'drag', key: '–', mouse: '', pad: '–', padInput: '' }
  const mouse = { ...drag, label: 'mouse', mouse: 'scrollTwoFingers' }
  const pad = { ...drag, label: 'pad', pad: 'Left stick', padInput: 'stick:left' }
  const actions = [drag, mouse, pad]
  expect(hintsFor('desk', play, actions)).toEqual([
    { label: 'mouse', inputs: [{ word: 'scrollTwoFingers' }] },
    { label: 'hintPause', inputs: [{ cap: 'Esc' }] },
  ])
  expect(hintsFor('pad', play, actions)).toEqual([
    { label: 'pad', inputs: [{ picture: 'stick:left' }] },
    { label: 'hintPause', inputs: [{ picture: 'button:9' }] },
  ])
})

test('a pad binding without a picture shows its words', () => {
  const back = { ...paint, padInput: 'button:8', pad: 'Pad 9' }
  expect(hintsFor('pad', play, [back])[0]).toEqual({ label: 'paint', inputs: [{ cap: 'Pad 9' }] })
  // A bound stick push has no picture: it shows the row's own words, never its id (I5).
  const push = { ...paint, padInput: 'axis:1:-', pad: 'Left stick up' }
  expect(hintsFor('pad', play, [push])[0]).toEqual({ label: 'paint', inputs: [{ cap: 'Left stick up' }] })
})

test('compact touch keeps at least 120 pixels for play at either width', () => {
  expect(layoutOf(719, 153, true)).toEqual({ shown: false, height: 34 })
  expect(layoutOf(719, 154, true)).toEqual({ shown: true, height: 34 })
  expect(layoutOf(720, 154, true)).toEqual({ shown: true, height: 34 })
})

test('layoutOf: 64 high from 720 wide, else 96; hidden when the game would be under 120 high', () => {
  expect(layoutOf(719, 600)).toEqual({ shown: true, height: 96 })
  expect(layoutOf(720, 600)).toEqual({ shown: true, height: 64 })
  // A 1280 by 720 window with the bar: room 668.
  expect(layoutOf(1280, 668)).toEqual({ shown: true, height: 64 })
  // Today's site frame on a small phone: 325 wide, room 130.
  expect(layoutOf(325, 130).shown).toBe(false)
  expect(layoutOf(400, 96 + 119).shown).toBe(false)
  expect(layoutOf(400, 96 + 120).shown).toBe(true)
  expect(layoutOf(800, 64 + 119).shown).toBe(false)
  expect(layoutOf(800, 64 + 120).shown).toBe(true)
})

test('C85: talk replaces every device legend with Next or Choose', () => {
  for (const slide of ['touch', 'pad', 'desk'] as const)
    for (const choices of [false, true])
      expect(hintsFor(slide, { kind: 'talk', choices }, rows).map((hint) => hint.label)).toEqual([
        choices ? 'hintChoose' : 'talkNext',
      ])
})
