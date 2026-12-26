import { slots, type KeyValue } from '@automataframework/core'
import { atom } from 'nanostores'
import type { screenControls } from '../platform/screen.ts'
import type { Parts } from '../parts/parts.ts'
import { waitForPress } from '../turns/press-to-start.ts'
import type { Step } from '../startup/startup.ts'
import { inDevelopment } from '../startup/tags.ts'

function iphoneSafari(framed: boolean) {
  const agent = navigator.userAgent
  return (
    /iPhone/.test(agent) &&
    /Version\/.*Safari/.test(agent) &&
    !framed &&
    !Reflect.get(navigator, 'standalone') &&
    !matchMedia('(display-mode: standalone)').matches
  )
}

export function fullGate(
  required: boolean,
  fullscreen: ReturnType<typeof screenControls>['page'],
  parts: Parts,
  framed: boolean,
) {
  const dev = required && inDevelopment()
  if (dev) console.info('This game requires full screen. The start button is skipped during development.')
  let enforce = required && !dev && fullscreen.can
  const gate = enforce && !fullscreen.on.get()
  const back = atom(false)
  async function enter() {
    enforce = await fullscreen.enter()
    back.set(false)
  }
  fullscreen.on.listen((on) => {
    if (!enforce) return
    if (on) {
      if (back.get()) parts.answer('return-fullscreen')
      return
    }
    const previous = document.activeElement
    back.set(true)
    void parts
      .ask(
        {
          title: 'fullscreenLeft',
          full: true,
          safe: '',
          buttons: [{ id: 'return-fullscreen', label: 'fullscreenBack', main: true }],
        },
        'fullscreen',
      )
      .then(enter)
      .then(() => {
        if (previous instanceof HTMLElement && previous.isConnected && previous.closest('.view'))
          previous.focus({ preventScroll: true })
      })
  })
  return {
    gate,
    back,
    async press(box: HTMLElement, word: (name: string) => string, vars: string) {
      await waitForPress(
        box,
        { tap: word(gate ? 'fullscreenTap' : 'tapToTry'), click: word(gate ? 'fullscreenClick' : 'clickToTry') },
        vars,
        framed,
      )
      if (gate) await enter()
    },
    tip(store: KeyValue, id: string, holds: (slot: string) => boolean): Step {
      const key = `automata:${id}:home-tip`
      return {
        needed: () =>
          required && !dev && !fullscreen.can && iphoneSafari(framed) && !slots.some(holds) && !store.get(key),
        async run() {
          await parts.ask({
            title: 'fullscreenLeft',
            body: 'addToHome',
            full: true,
            safe: 'ok',
            buttons: [{ id: 'ok', label: 'ok', main: true }],
          })
          store.set(key, '1')
        },
      }
    },
  }
}
