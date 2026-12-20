import type { Problem } from '@automataframework/core'

// A game's files sit in three folders under `public/` (owner, 2026-12-02):
// - `config/`: how the game is set up: its controls, the page around it and its look.
// - `screens/`: what the player sees and moves between: screens, the flow between them and the HUD.
// - `content/`: what the game is made of: levels, episodes, credits and every kind a game makes itself.
// Pattern: Convention over configuration: a kind's folder is fixed, so nobody has to choose one.

export type Folder = 'config' | 'screens' | 'content'

const configKinds = new Set([
  'controls',
  'page',
  'theme',
  'online',
  'cameras3D',
  'physics3D',
  'effects3D',
  'movement3D',
])
const screenKinds = new Set(['screen', 'flow', 'hud', 'select'])

const holds: Record<Folder, string> = {
  config: 'only how the game is set up',
  screens: 'only what the player sees',
  content: 'only what the game is made of',
}

/** The folder under `public/` that a file of this kind belongs in. */
export function folderFor(kind: string): Folder {
  if (configKinds.has(kind)) return 'config'
  if (screenKinds.has(kind)) return 'screens'
  return 'content'
}

const lineOf = (text: string, path: string): number => {
  const at = text.split('\n').findIndex((line) => line.includes(`"${path}"`))
  return at < 0 ? 1 : at + 1
}

/** Each file `automata.json` lists outside its kind's folder, with the line that lists it and where it goes. */
export function layoutProblems(text: string, listed: readonly { id: string; kind: string; path: string }[]): Problem[] {
  return listed.flatMap(({ id, kind, path }) => {
    const folder = folderFor(kind)
    if (path.startsWith(`${folder}/`) || (kind === 'figure3D' && path.startsWith('figures/'))) return []
    const name = path.split('/').at(-1) ?? path
    const top = path.includes('/') ? (path.split('/')[0] as string) : ''
    const where = top in holds ? `${top}/, which holds ${holds[top as Folder]}` : `public/${path}`
    return [
      {
        file: 'public/automata.json',
        line: lineOf(text, path),
        message: top in holds ? `"${id}" is a ${kind} file in ${where}.` : `"${id}" is a ${kind} file at ${where}.`,
        fix: `Move it to public/${folder}/${name} and write "${folder}/${name}" as its path.`,
      },
    ]
  })
}
