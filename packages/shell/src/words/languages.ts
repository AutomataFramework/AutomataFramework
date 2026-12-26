import { atom } from 'nanostores'
import { flushSync } from 'svelte'
import type { Parts } from '../parts/parts.ts'
import type { Settings } from '../settings/settings.ts'
import { languageName } from './words.ts'
import { createFetcher } from './fetch.ts'
import { fontFiles, readPack } from './files.ts'
import { lettersOf, withLetters } from './fonts.ts'
import { keepLanguage, keepSeconds, spokenQuestion } from './keep.ts'

const countdownPollMs = 100
const languagePackWaitMs = 300

/** The languages the shell has its own words in (step 7): English and Spanish built in, the other four fetched. */
export const shellLanguages = ['en', 'es', 'pt', 'ja', 'zh', 'ko'] as const

type Word = (name: string, inputs?: Record<string, unknown>, locale?: string) => string

/**
 * The page's languages: the shell's packs and letters fetched when a language is picked (or started in), the font lists
 * that carry them, and "Keep it?" after a change. A player who left mid-count starts in the language from before.
 */
export function openLanguages(
  settings: {
    get<Key extends keyof Settings>(name: Key): Settings[Key]
    set<Key extends keyof Settings>(name: Key, value: Settings[Key]): void
    subscribe(listener: (all: Settings) => void): unknown
  },
  api: { started: boolean },
) {
  const fetcher = createFetcher({
    fonts: fontFiles,
    readPack,
    face: (family, source, descriptors) => new FontFace(family, source, descriptors),
    add: (face) => document.fonts.add(face as FontFace),
    warn: (words) => console.warn(words),
  })
  const before = settings.get('languageBefore')
  if (before) settings.set('language', before)
  if (before) settings.set('languageBefore', '')
  /** Goes up as a pack arrives, so the words on the screens are asked for again. */
  const arrived = atom(0)
  const count = atom<number | null>(null)
  const keeper = keepLanguage(() => performance.now())
  let starting = true
  let shown = ''
  // In a style sheet of its own, not on the root's style, which the page's box sets whole.
  const sheet = globalThis.document?.head.appendChild(document.createElement('style'))
  settings.subscribe(({ language }) => {
    if (language === shown) return
    shown = language
    if (sheet) sheet.textContent = `:root{--automata-letters:${lettersOf(language)}}`
    if (!starting) void fetcher.want(language).then(() => arrived.set(arrived.get() + 1))
  })
  Object.assign(api, { languages: () => ({ fetched: fetcher.fetched(), count: count.get() }) })

  return {
    pack: fetcher.pack,
    want: fetcher.want,
    arrived,
    /** A look whose font lists carry the framework's letters. */
    look: withLetters,
    /** At start-up, behind the loading bar: the Latin letters, and the starting language's pack and letters. */
    async ready(): Promise<void> {
      await Promise.all([fetcher.latin(), fetcher.want(settings.get('language'))])
      starting = false
    },
    /**
     * The player picked `code`: it is on at once. After start-up (the "Pick your language" screen asks nothing) a
     * question asks to keep it, with a count from 10; any other answer, or the count running out, goes back.
     */
    change(code: string, parts: Parts, word: Word): void {
      const was = settings.get('language')
      if (code === was || keeper.asking()) return
      settings.set('language', code)
      if (!api.started) return
      keeper.start(was)
      settings.set('languageBefore', was)
      const [language, back] = [languageName(code), languageName(was)]
      // Written again as the language's words arrive; the way back stays in the language from before.
      const title = (): string => word('keepLanguage', { language })
      const body = (): string => word('keepLanguageBody', { before: back })
      count.set(keeper.secondsLeft())
      // Keys or a pad in the question: the focus goes back to the language's row after it, never for a finger.
      let keys = false
      const noteKeys = ({ target }: FocusEvent): void => {
        if (target instanceof Element && target.closest('.dialog')) keys = target.matches(':focus-visible')
      }
      document.addEventListener('focusin', noteKeys)
      const ticking = setInterval(() => {
        count.set(keeper.secondsLeft())
        if (keeper.due()) parts.answer('back')
      }, countdownPollMs)
      const buttons = [
        { id: 'keep', label: (): string => word('keepLanguageYes', { language }), main: true },
        { id: 'back', label: (): string => word('keepLanguageBack', { before: back }, was) },
      ]
      const seconds = (): string => word('secondsLeft', { seconds: keepSeconds })
      const spoken = (): string => spokenQuestion({ title: title(), seconds: seconds(), body: body() })
      // Give the question a chance to be spoken in the new language even when its pack is still loading.
      const here = Promise.race([fetcher.want(code), new Promise((done) => setTimeout(done, languagePackWaitMs))])
      const asked = here.then(() => parts.ask({ title, body, buttons, safe: 'back', count, spoken }))
      void asked.then((answer) => {
        clearInterval(ticking)
        document.removeEventListener('focusin', noteKeys)
        count.set(null)
        const goBack = keeper.end(answer === 'keep' ? 'keep' : 'back')
        if (goBack) settings.set('language', goBack)
        settings.set('languageBefore', '')
        // A frame late, and only while the focus is nowhere: an arrow pressed since the answer has moved it already.
        if (keys)
          requestAnimationFrame(() => {
            flushSync()
            if (document.activeElement && document.activeElement !== document.body) return
            document.querySelector<HTMLElement>('.view [role="radio"][aria-checked="true"]')?.focus()
          })
      })
    },
  }
}

export type Languages = ReturnType<typeof openLanguages>
