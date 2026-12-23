import { stateMachine } from '@automataframework/core'
import type { Flow } from '../formats/screen-schemas.ts'

/** Where the player is: on a screen, playing, or being asked a question over either. */
export type Place = {
  /** The flow's name for this state. */
  at: string
  screen?: string | undefined
  hud?: string | undefined
  /** True on the state that plays the game, with or without a HUD. */
  play: boolean
  resumeCount?: boolean | undefined
  /** Set while a question is up: the word that asks it. */
  asking?: string | undefined
  /** Milliseconds until `timeout` happens by itself, when this state says so. */
  after?: number | undefined
  /** Milliseconds before `skip` is taken, when this state holds it. */
  skipAfter?: number | undefined
}

/**
 * The flow file as a plain machine. An event moves the player from one state to the next by the state's `on`. `back`
 * goes to where the player came from unless the state says otherwise. A target `{ ask, yes }` asks first: `ask-yes`
 * goes on, `ask-no` (or `back`) stays. Built-in events are skip, timeout, new-game, continue, pause, resume, win,
 * lose, retry and back; a flow may add its own. The way back is a pushdown stack (core's `stateMachine`), its top the
 * state the player is in; going to a state already in it pops back to it, so a state is in it at most once.
 */
export function createFlow(flow: Flow, options: { startPlaying?: boolean } = {}) {
  const playing = Object.entries(flow.screens).find(([, state]) => plays(state))?.[0]
  // Every name the flow says, so a link to a state it lacks still goes there (`flowProblems` names that mistake).
  const machine = stateMachine<undefined>(Object.fromEntries([...namesIn(flow)].map((name) => [name, {}])))
  const stack: string[] = []
  const begin = (name: string): void => {
    stack.length = 0
    machine.push(stack, name, undefined)
  }
  const top = (): string => machine.top(stack) as string
  let question: { word: string; yes: string } | undefined
  begin(options.startPlaying && playing ? playing : flow.start)

  const place = (): Place => {
    const at = top()
    const state = flow.screens[at]
    const play = state !== undefined && plays(state)
    const { screen, hud, after, skipAfter } = state ?? {}
    return { at, screen, hud, play, resumeCount: state?.resumeCount, asking: question?.word, after, skipAfter }
  }
  function go(target: string): void {
    if (!machine.popTo(stack, target, undefined)) machine.push(stack, target, undefined)
    question = undefined
  }

  return {
    players: flow.players ?? { least: 1, most: 1 },
    place,
    join() {
      const state = Object.entries(flow.screens).find(([, one]) => one.screen === 'join')
      if (state) go(state[0])
    },
    /** True when the event changed where the player is. */
    send(event: string): boolean {
      if (question) {
        if (event === 'ask-yes') go(question.yes)
        else if (event === 'ask-no' || event === 'back') question = undefined
        else return false
        return true
      }
      const target = flow.screens[top()]?.on[event]
      if (target === undefined) return event === 'back' && machine.pop(stack, undefined)
      if (typeof target === 'string') go(target)
      else question = { word: target.ask, yes: target.yes }
      return true
    },
    /** Goes straight to a named state, forgetting the way back. */
    to(name: string): void {
      begin(name in flow.screens ? name : flow.start)
      question = undefined
    },
    /** Goes straight to the state that plays the game (a saved game being continued). */
    play(): boolean {
      if (!playing) return false
      begin(playing)
      question = undefined
      return true
    },
    /**
     * How many steps Back would undo: the states behind this one, less a splash that moves on by itself (one with a
     * timeout), and a question showing.
     */
    depth: (): number =>
      stack.slice(0, -1).filter((name) => flow.screens[name]?.on.timeout === undefined).length + (question ? 1 : 0),
    /** True when the state handles this event. */
    handles: (event: string): boolean => flow.screens[top()]?.on[event] !== undefined,
  }
}

/** The start, every state and every state a link goes to. */
function namesIn(flow: Flow): Set<string> {
  const names = new Set([flow.start, ...Object.keys(flow.screens)])
  for (const state of Object.values(flow.screens))
    for (const target of Object.values(state.on)) names.add(typeof target === 'string' ? target : target.yes)
  return names
}

/** A state plays the game when it says `"play": true`, or names a HUD (how a flow said it before the HUD was optional). */
const plays = (state: Flow['screens'][string]): boolean => state.play === true || state.hud !== undefined

/**
 * The screen the shell makes itself after a win in a game with episodes: `"screen": "next-episode"`. On a state that
 * shows it, the `next-episode` event is the shell's: it starts the next episode only when this edition has it open.
 */
export const nextEpisodeName = 'next-episode'

/**
 * What is wrong with the flow's links to the other files, one plain sentence each. `episodes` says the game lists an
 * episodes file, which the shell's own next-episode screen needs.
 */
export function flowProblems(
  flow: Flow,
  screens: Set<string>,
  huds: Set<string>,
  episodes = false,
): { name: string; message: string; fix: string }[] {
  const found: { name: string; message: string; fix: string }[] = []
  const known = new Set(Object.keys(flow.screens))
  const unknown = (name: string, message: string, fix: string): number => found.push({ name, message, fix })
  const multiplayer = (flow.players?.most ?? 1) > 1
  if (multiplayer && !Object.values(flow.screens).some((state) => state.screen === 'join'))
    unknown('players', 'Players need a place to join.', 'Add a state with "screen": "join".')
  if (!known.has(flow.start))
    unknown(flow.start, `The flow starts at "${flow.start}", which it does not have.`, 'Start at one of its screens.')
  for (const [name, state] of Object.entries(flow.screens)) {
    if (state.resumeCount && !plays(state))
      unknown(name, `"${name}" counts down without play.`, 'Use "resumeCount" only on a state that plays.')
    if (state.screen !== undefined && plays(state))
      unknown(name, `"${name}" must show a screen or play the game, not both.`, 'Take out its "screen", or its "play".')
    if (state.skipAfter !== undefined && !(state.after !== undefined && state.after > state.skipAfter)) {
      const moves = state.after === undefined ? 'never moves on by itself' : `moves on by itself at ${state.after} ms`
      unknown(
        name,
        `"${name}" holds its skip for ${state.skipAfter} ms but ${moves}.`,
        'Give it an "after" later than its "skipAfter".',
      )
    }
    if (state.screen === undefined && !plays(state))
      unknown(name, `"${name}" must show a screen or play the game.`, 'Give it a "screen", or "play": true.')
    if (multiplayer && state.screen === 'join') {
      for (const event of ['start', 'back'])
        if (state.on[event] === undefined)
          unknown(name, `"${name}" needs a "${event}" destination.`, `Add "${event}" to its "on".`)
    } else if (state.screen === 'new-game-plus') {
      if (state.on['new-game-plus'] === undefined)
        unknown(
          name,
          `"${name}" shows the new-game-plus screen but does not say where "new-game-plus" goes.`,
          'Add "new-game-plus" to its "on", with the state that plays.',
        )
    } else if (state.screen === nextEpisodeName) {
      if (!episodes)
        unknown(
          name,
          `"${name}" shows the next-episode screen, but no episodes file is listed.`,
          'List an episodes file in automata.json, or show another screen.',
        )
      // Its two buttons send these, so a state without them would leave a button that does nothing.
      for (const event of ['next-episode', 'main-menu'])
        if (state.on[event] === undefined)
          unknown(
            name,
            `"${name}" shows the next-episode screen but does not say where "${event}" goes.`,
            `Add "${event}" to its "on".`,
          )
    } else if (state.screen !== undefined && !screens.has(state.screen))
      unknown(
        state.screen,
        `"${name}" shows the screen "${state.screen}", which is not in automata.json.`,
        'List that screen file, or use another.',
      )
    if (state.hud !== undefined && !huds.has(state.hud))
      unknown(
        state.hud,
        `"${name}" shows the hud "${state.hud}", which is not in automata.json.`,
        'List that hud file, or use another.',
      )
    for (const target of Object.values(state.on)) {
      const to = typeof target === 'string' ? target : target.yes
      if (!known.has(to))
        unknown(to, `"${name}" goes to "${to}", which the flow does not have.`, 'Go to one of its screens.')
    }
  }
  return found
}
