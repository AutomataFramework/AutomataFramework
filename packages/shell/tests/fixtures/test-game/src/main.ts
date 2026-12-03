import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/figtree/index.css'
import '@fontsource/opendyslexic/400.css'
import '@fontsource/opendyslexic/700.css'
import { events, startGame } from '@automataframework/shell'
import { game } from './game.ts'

// `?throw` makes the game's own code fail on tick 100, to show the screens carry on.
if (new URLSearchParams(location.search).has('throw')) (globalThis as { throwAt?: number }).throwAt = 100

// What a game's own code hears on the shell's events, in order, for the tests to read.
const heard: string[] = []
Object.assign(globalThis, { heard })
for (const name of ['pause', 'resume', 'win', 'lose', 'padLost'] as const) events.on(name, () => heard.push(name))

// `?edition=ultimate` plays the Ultimate Edition, which opens episode two; with none it is the Standard Edition.
const edition = new URLSearchParams(location.search).get('edition') ?? undefined
// `?inside` plays in a part of the page, not the whole of it, as a game shown inside another page's layout does.
const inside = new URLSearchParams(location.search).has('inside') ? document.createElement('div') : undefined
if (inside) {
  inside.style.cssText = 'position:relative;width:300px;height:400px;margin:20px'
  document.body.append(inside)
}
startGame(game, { ...(edition ? { edition } : {}), ...(inside ? { root: inside } : {}) })
