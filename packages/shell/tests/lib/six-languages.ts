// The test game built with all six of the shell's languages listed, for the journeys that read every language.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildGame, gameDir, oneAtATime, serve, setRoundSeconds } from './test-game.ts'

const shellDir = fileURLToPath(new URL('../../', import.meta.url))
export const six = ['en', 'es', 'pt', 'ja', 'zh', 'ko'] as const
export const names: Record<string, string> = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  ja: '日本語',
  zh: '中文',
  ko: '한국어',
}
/** The shell's own words in a language, as its pack (or built-in file) has them. */
export const shellWords = (language: string): Record<string, string> =>
  JSON.parse(readFileSync(join(shellDir, 'messages', `${language}.json`), 'utf8')) as Record<string, string>

let includesOnline = false
let sixGame: { built: string; url: string; close(): Promise<void> } | undefined
/** The test game built with all six languages listed and the game's own words for the four new ones, served once. */
export async function builtWithSix(online = false): Promise<{ built: string; url: string }> {
  if (includesOnline !== online) await closeSix()
  includesOnline = online
  if (sixGame) return sixGame
  // Beside the shell's own node_modules, so the copy finds the same packages the test game does.
  const dir = mkdtempSync(join(shellDir, 'node_modules', '.six-languages-'))
  cpSync(gameDir, dir, { recursive: true, filter: (path) => !path.includes('node_modules') })
  for (const language of ['pt', 'ja', 'zh', 'ko'])
    cpSync(join(shellDir, 'tests/fixtures/languages', `${language}.json`), join(dir, 'messages', `${language}.json`))
  const listPath = join(dir, 'public/automata.json')
  const list = JSON.parse(readFileSync(listPath, 'utf8')) as { languages: string[] }
  list.languages = [...six]
  writeFileSync(listPath, JSON.stringify(list))
  if (online) {
    const manifest = JSON.parse(readFileSync(listPath, 'utf8'))
    manifest.content.push({ id: 'online', kind: 'online', path: 'config/online.json' })
    writeFileSync(listPath, JSON.stringify(manifest))
    writeFileSync(
      join(dir, 'public/config/online.json'),
      JSON.stringify({ format: 1, id: 'online', kind: 'online', server: 'http://127.0.0.1' }),
    )
  }
  const built = join(dir, 'dist')
  mkdirSync(built, { recursive: true })
  await oneAtATime(join(dir, 'node_modules', '.lock'), () => buildGame(dir, built))
  setRoundSeconds(built)
  const server = await serve(built)
  sixGame = { built, ...server, close: async () => (await server.close(), rmSync(dir, { recursive: true })) }
  return sixGame
}
/** Stops serving the six-language game and deletes it; a spec that used it calls this after all its tests. */
export async function closeSix(): Promise<void> {
  await sixGame?.close()
  sixGame = undefined
}
