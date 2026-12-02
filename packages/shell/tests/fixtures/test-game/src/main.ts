import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/figtree/index.css'
import { events, startGame } from '@automataframework/shell'
import { game } from './game.ts'
import { thingsGame } from './things-game.ts'
import * as messages from './paraglide/messages.js'

// `?throw` makes the game's own code fail on tick 100, to show the screens carry on.
if (new URLSearchParams(location.search).has('throw')) (globalThis as { throwAt?: number }).throwAt = 100

// What a game's own code hears on the shell's events, in order, for the tests to read.
const heard: string[] = []
Object.assign(globalThis, { heard })
for (const name of ['pause', 'resume', 'win', 'lose', 'padLost'] as const) events.on(name, () => heard.push(name))

// `?edition=ultimate` plays the Ultimate Edition, which opens episode two; with none it is the Standard Edition.
const edition = new URLSearchParams(location.search).get('edition') ?? undefined
// `?things` plays the same game built the ECS way: entities in the world, the score and timer in the store.
const things = new URLSearchParams(location.search).has('things')
if (things) startGame(thingsGame, { messages, ...(edition ? { edition } : {}) })
else startGame(game, { messages, ...(edition ? { edition } : {}) })
