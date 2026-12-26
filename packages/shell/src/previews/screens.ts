import { atom } from 'nanostores'
import { flushSync, mount, unmount } from 'svelte'
import type { Manifest, ScreenProblem } from '@automataframework/core'
import type { previewPage } from '@automataframework/core/browser'
import type { Host } from '../host/host.ts'
import type { Files } from '../files/page.ts'
import type { createWords } from '../words/words.ts'
import type { Languages } from '../words/languages.ts'
import { lettersOf } from '../words/fonts.ts'
import { markLanguage } from '../words/page-language.ts'
import { screenClasses } from '../root/view.ts'
import { pickLanguage, flashingWarning } from '../startup/startup.ts'
import Dialog from '../parts/Dialog.svelte'
import Screen from '../screens/Screen.svelte'
import { measure } from './measure.ts'

export type Parts = {
  box: HTMLElement
  host: Host
  screens: Files['screens']
  direction: Manifest['direction']
  words: ReturnType<typeof createWords>
  languages: Languages
}
const sizes = /* @__PURE__ */ new Map([
  ['phone', [360, 640]],
  ['phone-landscape', [640, 360]],
  ['tablet', [768, 1024]],
  ['tablet-landscape', [1024, 768]],
  ['desktop', [1280, 720]],
  ['desktop-portrait', [720, 1280]],
])
type Check = NonNullable<ReturnType<typeof previewPage>['check']>

function open(parts: Parts, screen: string, size: string, language: string) {
  const { host, box, words } = parts
  const file = parts.screens.get(screen) ?? (screen === pickLanguage.id ? pickLanguage : undefined)
  if (!file && screen !== 'flashing-warning') throw Error('Unknown screen "' + screen + '".')
  const [width, height] =
    sizes.get(size) ?? (/^[1-9]\d{1,3}x[1-9]\d{1,3}$/.test(size) ? size.split('x').map(Number) : [])
  if (!width || !height) throw Error('Unknown screen size "' + size + '".')
  const shell = box.querySelector<HTMLElement>('.automata-shell')!
  const root = shell.cloneNode(false) as HTMLElement
  root.inert = true
  root.classList.remove('motion-0', 'motion-1')
  root.classList.add('motion-2')
  root.style.setProperty('--mo', '0')
  root.style.setProperty('--automata-letters', lettersOf(language))
  Object.assign(root.style, {
    position: 'fixed',
    inset: '0 auto auto 0',
    opacity: '0',
    width: width + 'px',
    height: height + 'px',
    overflow: 'hidden',
  })
  markLanguage(root, language, parts.direction)
  const layer = shell.querySelector('.layer')!.cloneNode(false) as HTMLElement
  root.append(layer)
  const target = layer.appendChild(document.createElement('div'))
  target.className = file
    ? screenClasses(file.layout)
    : 'modal absolute inset-0 [container-type:size] flex justify-center items-stretch bg-page'
  root.dataset.screen = screen
  const local: Host = {
    ...host,
    look: host.lookAt(host.settings.get().palette),
    stageWidth: atom(width),
    settings: atom({ ...host.settings.get(), language, motion: 2 as const }),
    t: atom((name: string, inputs?: Record<string, unknown>) => words.word(name, inputs, language)),
  }
  box.append(root)
  try {
    const component = file
      ? mount(Screen, { target, props: { screen: file }, context: new Map([['host', local]]) })
      : mount(Dialog, { target, props: { dialog: flashingWarning, look: local.look, t: local.t, answer: () => {} } })
    return {
      root,
      close() {
        void unmount(component)
        root.remove()
      },
    }
  } catch (error) {
    root.remove()
    throw error
  }
}

export function screenCheck(parts: Parts): Check {
  return async (selection, signal) => {
    const result: ScreenProblem[] = []
    const languages = selection.languages ?? parts.host.languages
    if (languages.some((language) => !parts.host.languages.includes(language)))
      throw Error('Choose a language in the game.')
    await Promise.all(languages.map((language) => parts.languages.want(language)))
    for (const screen of selection.screens ?? parts.screens.keys())
      for (const size of selection.sizes ?? sizes.keys())
        for (const language of languages) {
          signal.throwIfAborted()
          const { root, close } = open(parts, screen, size, language)
          signal.addEventListener('abort', close, { once: true })
          try {
            flushSync()
            root.getBoundingClientRect()
            // oxlint-disable-next-line no-await-in-loop -- each screen owns the measurement area until its fonts settle
            await document.fonts.ready
            signal.throwIfAborted()
            flushSync()
            // oxlint-disable-next-line no-await-in-loop -- decode this screen's skins before unmounting it
            result.push(...(await measure(root, { screen, size, language })))
          } finally {
            signal.removeEventListener('abort', close)
            if (root.isConnected) close()
          }
        }
    return result
  }
}
