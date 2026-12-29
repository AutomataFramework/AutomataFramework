import type { KeyValue, HostPort } from '@automataframework/core'
import type { Dialog } from '../dialogs/modals.ts'
import type { Step } from './startup.ts'

export type StartPage = {
  events: EventTarget
  lifecycle: HostPort['lifecycle']
  frame(run: () => void): void
  reload(): void
}

const reading = [
  'language',
  'textSize',
  'contrast',
  'palette',
  'motion',
  'readableFont',
  'narrate',
  'narrateGame',
  'subtitles',
  'subtitleSize',
  'subtitleBackground',
]

function attempt<Value>(run: () => Value): Value | null {
  try {
    return run()
  } catch {
    return null
  }
}

function readingSettings(store: KeyValue, key: string): string | null {
  const settings = attempt(() => JSON.parse(store.get(key) ?? 'null'))
  if (!settings || typeof settings !== 'object') return null
  // A stored object without languagePicked counts as a player who already picked a language.
  const kept = Object.fromEntries(reading.map((name) => [name, settings[name]]))
  return JSON.stringify({ ...kept, languagePicked: false })
}

export function createSafeStart(page: StartPage) {
  let leave: (() => void) | undefined
  let phase: 'idle' | 'loading' | 'guarded' | 'done' = 'idle'
  let found: 'starting' | 'recovering' | null = null
  let paused = false
  let pendingFailure = false
  let store: KeyValue
  let mark: string
  let settings: string

  const write = (value: string | null, key = mark) =>
    attempt(() => (value === null ? store.remove(key) : store.set(key, value)))
  const working = () => (found ? 'recovering' : 'starting')
  function failed(): void {
    if (phase !== 'loading' && phase !== 'guarded') return
    if (paused) {
      pendingFailure = true
      return
    }
    leave?.()
    write(working())
    phase = 'done'
  }

  return {
    open(storage: KeyValue, gameId: string): KeyValue {
      store = storage
      mark = `automata:${gameId}:start`
      settings = `automata:${gameId}:settings`
      const value = attempt(() => store.get(mark) ?? '')
      if (value === null) return store
      if (value === 'starting' || value === 'recovering') found = value
      if (write(working()) === null) return store
      phase = 'loading'
      const pause = () => {
        if (paused) return
        paused = true
        if (phase === 'loading') write(found)
      }
      // WebKit can reject loads before pagehide. Pausing gameplay this early would push history during reload.
      page.events.addEventListener('beforeunload', pause)
      const stopPause = page.lifecycle.onPause(pause)
      const stopResume = page.lifecycle.onResume(() => {
        paused = false
        if (pendingFailure) {
          pendingFailure = false
          failed()
        } else if (phase === 'loading') write(working())
      })
      leave = () => {
        page.events.removeEventListener('beforeunload', pause)
        stopPause()
        stopResume()
      }
      if (!found) return store
      const memory = new Map([[settings, found === 'starting' ? readingSettings(store, settings) : null]])
      return {
        get: (key) => memory.get(key) ?? null,
        set: (key, text) => void memory.set(key, text),
        remove: (key) => void memory.delete(key),
      }
    },
    cancel() {
      if (phase !== 'loading') return
      leave?.()
      write(found)
      phase = 'done'
    },
    guarded(show: (error: unknown) => void) {
      if (phase === 'loading') {
        write(found)
        phase = 'guarded'
      }
      return (error: unknown) => {
        failed()
        show(error)
      }
    },
    failed,
    shown() {
      page.frame(() => {
        leave?.()
        pendingFailure = false
        phase = 'done'
      })
    },
    step(ask: (dialog: Dialog) => Promise<string>, target?: { box: HTMLElement; device: { get(): string } }): Step {
      return {
        needed: () => phase !== 'idle' && found !== null,
        async run() {
          // Set pointer focus before the dialog's own frame. Never move focus back after an early arrow.
          page.frame(() => {
            const input = target?.device.get()
            const main = target?.box.querySelector<HTMLElement>('.dialog:not(:focus-within) button.primary')
            if (input === 'touch' || input === 'mouse') main?.focus({ focusVisible: false } as FocusOptions)
          })
          const answer = await ask({
            title: 'safeStart',
            body: 'safeStartBody',
            buttons: [
              { id: 'defaults', label: 'safeStartDefaults', main: true },
              { id: 'again', label: 'safeStartAgain' },
            ],
            safe: 'again',
            full: true,
          })
          leave?.()
          phase = 'done'
          if (answer === 'defaults') write(null, settings)
          write(null)
          page.reload()
          return new Promise<void>(() => {})
        },
      }
    },
  }
}
