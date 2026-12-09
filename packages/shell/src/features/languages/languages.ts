import { atom } from 'nanostores'
import { flushSync } from 'svelte'
import type { Parts } from '../parts/parts.ts'
import type { Settings } from '../settings/settings.ts'
import { registerFonts } from '../theme/css.ts'
import { languageName } from '../words/words.ts'
import { createFetcher } from '../letters/fetch.ts'
import { fontFiles, readPack } from '../letters/files.ts'
import { lettersOf, withLetters } from '../letters/fonts.ts'
import { keepLanguage, spokenQuestion } from './keep.ts'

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
  loading: { done(path: string): void },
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
    arrived,
    /** A look whose font lists carry the framework's letters. */
    look: withLetters,
    /** At start-up, behind the loading bar: the game's fonts, the Latin letters, and the starting language's pack and letters. */
    async ready(assets: { id: string; kind: string; path: string }[]): Promise<void> {
      await Promise.all([
        registerFonts(assets, document.fonts),
        fetcher.latin(),
        fetcher.want(settings.get('language')),
      ])
      for (const font of assets.filter((asset) => asset.kind === 'font')) loading.done(font.path)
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
      const title = word('keepLanguage', { language })
      const body = word('keepLanguageBody', { before: back })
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
      }, 100)
      const buttons = [
        { id: 'keep', label: word('keepLanguageYes', { language }), main: true },
        { id: 'back', label: word('keepLanguageBack', { before: back }, was) },
      ]
      const spoken = spokenQuestion({ title, seconds: word('secondsLeft', { seconds: count.get() }), body })
      void parts.ask({ title, body, buttons, safe: 'back', ready: true, count, spoken }).then((answer) => {
        clearInterval(ticking)
        document.removeEventListener('focusin', noteKeys)
        count.set(null)
        const goBack = keeper.end(answer === 'keep' ? 'keep' : 'back')
        if (goBack) settings.set('language', goBack)
        settings.set('languageBefore', '')
        if (keys)
          requestAnimationFrame(() => {
            flushSync()
            document.querySelector<HTMLElement>('.view [role="radio"][aria-checked="true"]')?.focus()
          })
      })
    },
  }
}

export type Languages = ReturnType<typeof openLanguages>
