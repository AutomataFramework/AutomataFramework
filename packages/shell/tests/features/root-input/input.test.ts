import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import type { Host, View } from '../../../src/features/host/host.ts'
import type { PadCommand } from '../../../src/features/remap/pad.ts'
import { createRootInput } from '../../../src/features/root-input/input.ts'

// Each column is the command sent in play, on a screen, in a dialog, in replay and while capturing a key.
const states = ['play', 'screen', 'dialog', 'replay', 'capturing'] as const
type Commands = [string, string, string, string, string]
const keys: Record<string, Commands> = {
  Escape: ['pause', 'back', 'escape', 'close', ''],
  Tab: ['', 'tab', 'next', '', ''],
  Enter: ['', '', '', '', ''],
  ' ': ['', '', '', 'play-or-pause', ''],
  ArrowLeft: ['', 'previous', 'previous', 'jump-back', ''],
  ArrowRight: ['', 'next', 'next', 'jump-forward', ''],
  ArrowUp: ['', 'previous', 'previous', 'faster', ''],
  ArrowDown: ['', 'next', 'next', 'slower', ''],
}
const pad: Record<PadCommand, Commands> = {
  back: ['', 'back', 'escape', 'close', 'cancel'],
  start: ['pause', 'resume', '', 'choice', 'resume'],
  press: ['', 'click', 'click', 'play-or-pause', 'click'],
  left: ['', 'previous', 'previous', 'jump-back', 'previous'],
  right: ['', 'next', 'next', 'jump-forward', 'next'],
  up: ['', 'previous', 'previous', 'faster', 'previous'],
  down: ['', 'next', 'next', 'slower', 'next'],
  slower: ['tab-1', 'tab-1', '', 'slower', 'tab-1'],
  faster: ['tab1', 'tab1', '', 'faster', 'tab1'],
  video: ['', '', '', 'video', ''],
  picture: ['', '', '', 'picture', ''],
}

function Input() {}
function Element() {}

test('root input routes keys and pad presses using the current stores', () => {
  const commands: string[] = []
  const record = (command: string) => commands.push(command)
  const view = atom<View>({ kind: 'play' })
  const dialog = atom(false)
  const capturing = atom<string | null>(null)
  const host = {
    game: { open: atom(false), talk: atom(null), tab: (step: number) => record('tab' + step) },
    parts: { dialog, escape: () => record('escape') },
    sideways: { asking: atom(false) },
    turn: { asking: atom(false) },
    film: { saving: atom(false), saveVideo: () => record('video'), savePicture: () => record('picture') },
    replay: { command: record },
    access: { navigated: (move?: () => void) => (move ? move() : record('tab')) },
    capturing,
    capture: (value: null) => capturing.set(value),
    reportControls: () => record('cancel'),
    noteKeyboard() {},
    settleFocus() {},
    send: record,
  }
  const button = (name: string) => ({
    closest: (selector: string) => (selector === '.modal' && dialog.get() ? true : null),
    getClientRects: () => [1],
    click: () => record('click'),
    focus: () => record(name),
  })
  const activeElement = button('current')
  const root = {
    querySelectorAll: () => [button('previous'), activeElement, button('next')],
    querySelector: (selector: string) =>
      selector.startsWith('.save-choice') ? { focus() {}, click: () => record('choice') } : null,
  }
  const globals = {
    document: { activeElement },
    HTMLInputElement: Input,
    HTMLElement: Element,
    requestAnimationFrame: () => 1,
  }
  const original = Object.getOwnPropertyDescriptors(globalThis)
  Object.assign(globalThis, globals)
  try {
    const input = createRootInput(host as unknown as Host, view, () => root as unknown as HTMLElement)
    for (const index of [0, 1, 2, 3, 4] as const) {
      const state = states[index]
      view.set(
        state === 'play' || state === 'replay'
          ? { kind: state }
          : { kind: 'screen', screen: { format: 1, kind: 'screen', id: 'menu', items: [] } },
      )
      dialog.set(state === 'dialog')
      for (const [key, expected] of Object.entries(keys)) {
        capturing.set(state === 'capturing' ? 'jump' : null)
        input.keydown({ key, preventDefault() {} } as KeyboardEvent)
        expect(commands.splice(0).join(','), state + ' ' + key).toBe(expected[index])
      }
      for (const command of Object.keys(pad) as PadCommand[]) {
        capturing.set(state === 'capturing' ? 'jump' : null)
        input.padPress(command)
        expect(commands.splice(0).join(','), state + ' ' + command).toBe(pad[command][index])
      }
    }
  } finally {
    for (const name of Object.keys(globals)) {
      const descriptor = original[name]
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
})
