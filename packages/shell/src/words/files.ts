import list from '@automataframework/shell/fonts/fonts.json' with { type: 'json' }
import latin from '@automataframework/shell/fonts/noto-sans-latin.woff2?url'
import latinExt from '@automataframework/shell/fonts/noto-sans-latin-ext.woff2?url'
import ja400 from '@automataframework/shell/fonts/noto-sans-ja-400.woff2?url'
import ja700 from '@automataframework/shell/fonts/noto-sans-ja-700.woff2?url'
import zh400 from '@automataframework/shell/fonts/noto-sans-zh-400.woff2?url'
import zh700 from '@automataframework/shell/fonts/noto-sans-zh-700.woff2?url'
import ko400 from '@automataframework/shell/fonts/noto-sans-ko-400.woff2?url'
import ko700 from '@automataframework/shell/fonts/noto-sans-ko-700.woff2?url'
import type { FontFile, Pack } from './fetch.ts'

const addresses: Record<string, string> = {
  'noto-sans-latin.woff2': latin,
  'noto-sans-latin-ext.woff2': latinExt,
  'noto-sans-ja-400.woff2': ja400,
  'noto-sans-ja-700.woff2': ja700,
  'noto-sans-zh-400.woff2': zh400,
  'noto-sans-zh-700.woff2': zh700,
  'noto-sans-ko-400.woff2': ko400,
  'noto-sans-ko-700.woff2': ko700,
}

/** The shell's font files as `fonts.json` lists them, each with its address in the built game. */
export const fontFiles: FontFile[] = list.map((font) =>
  Object.assign({ address: addresses[font.file] ?? font.file }, font),
)

// Each its own piece of a built game, fetched only when asked for (written out, so the game's build can see each).
const packs: Record<string, () => Promise<{ default: Pack }>> = {
  pt: () => import('@automataframework/shell/messages/pt.json'),
  ja: () => import('@automataframework/shell/messages/ja.json'),
  zh: () => import('@automataframework/shell/messages/zh.json'),
  ko: () => import('@automataframework/shell/messages/ko.json'),
}

/** Fetches the shell's words in a language it does not carry built in; undefined for English, Spanish and the rest. */
export const readPack = (code: string): Promise<Pack> | undefined => packs[code]?.().then((pack) => pack.default)
