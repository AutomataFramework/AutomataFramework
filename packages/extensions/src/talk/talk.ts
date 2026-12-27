import { gameTick } from '@automataframework/core'
import {
  type Simulation,
  type RuleManager,
  type RuleMemory,
  type RuleEvent,
  type Ticking,
  feedback,
  flagOf,
  setFlag,
} from '@automataframework/core'
import { type DialogueFile, type Card, actions, talkProblems } from './schema.ts'

/** Describes a selectable dialogue response. */
export type TalkChoice = { words: string; open: boolean }
/** Tracks the current speaker, line and available choices. */
export type OpenTalk = {
  file: string
  card: string
  line: number
  speaker: string
  words: string
  owner?: string
  visited?: string[]
  choices?: TalkChoice[]
}
/** Records a speaker, message and optional player selection. */
export type TalkLogLine = [speaker: string, words: string, chosen?: true]
/** Tracks conversations and dialogue history. */
export type Talks = { open: Record<string, OpenTalk>; log: TalkLogLine[] }
/** Creates initial conversation state. */
export const createTalks = (): Talks => ({ open: {}, log: [] })
/** Limits the number of retained dialogue lines. */
export const talkLogMost = 300
/** Sets the duration of spoken feedback in ticks. */
export const spokenTicks = 180
/** Identifies the player and subject of a scripted event. */
export type Who<Subject> = { player?: number; subject?: Subject }
/**
 * Checks whether dialogue holds a player's controls.
 * @param talks - Conversation state.
 * @param player - Player to check.
 */
export const talkHolds = (talks: Talks, player: number) => Object.hasOwn(talks.open, player)
/** Runs dialogue and processes player choices. */
export type Talker<Subject = undefined> = ReturnType<typeof createTalker<Subject>>
type Entry = { file: string; card: Card }
const seen = ({ file, card }: Entry) => `talk.${file}.${card.id}.seen`
function log(talks: Talks, line: TalkLogLine) {
  talks.log.push(line)
  if (talks.log.length > talkLogMost) talks.log.shift()
}

function say(
  simulation: Simulation,
  state: Ticking,
  talks: Talks,
  { speaker = '', words, ticks = spokenTicks }: { speaker?: string; words: string; ticks?: number },
) {
  log(talks, [speaker, words])
  feedback(simulation, { type: 'line', speaker, words, ticks, at: gameTick(state) })
}

/**
 * Builds a dialogue controller after validating conversations.
 * @param manager - Rule manager for dialogue actions.
 * @param files - Conversations to run.
 * @param skippable - Dialogue IDs exempt from ending checks.
 */
export function createTalker<Subject = undefined>(
  manager: RuleManager<Subject>,
  files: readonly DialogueFile[],
  skippable?: ReadonlySet<string>,
) {
  const [problem] = talkProblems(files, skippable)
  if (problem) throw new Error(problem)
  const cards = files
    .flatMap(({ id, cards: rows }) => rows.map((card) => ({ file: id, card })))
    .toSorted(
      ({ card: a }, { card: b }) =>
        (b.when?.length ?? 0) - (a.when?.length ?? 0) || (b.priority ?? 0) - (a.priority ?? 0),
    )
  const find = (file: string, id: string) => cards.find((entry) => entry.file === file && entry.card.id === id)
  function turn(simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, who: Who<Subject> = {}) {
    const player = who.player ?? 0
    const options = { ...who, player, tick: gameTick(state), trigger: 'talk' }
    const current = talks.open[player]
    const entry = current && find(current.file, current.card)
    const passes = (row: Pick<Card, 'when'>) => manager.test(memory, row.when ?? [], options)
    function refresh(open: OpenTalk, line: Card['lines'][number]) {
      if (line.choices) open.choices = line.choices.map((choice) => ({ words: choice.words, open: passes(choice) }))
    }
    function show(target: Entry, position = 0) {
      const { card, file } = target
      const line = card.lines[position]!
      const open: OpenTalk = { file, card: card.id, line: position, speaker: line.speaker ?? '', words: line.words }
      if (current?.owner) {
        open.owner = current.owner
        open.visited = [...new Set([...(current.visited ?? []), current.card])]
      }
      talks.open[player] = open
      if (position === 0) setFlag(memory, seen(target), true)
      log(talks, [open.speaker, open.words])
      if (line.then) manager.run(simulation, memory, line.then, options)
      refresh(open, line)
      return true
    }
    function advance(index?: number) {
      if (!current || !entry) return false
      const { card, file } = entry
      const line = card.lines[current.line]!
      if (index !== undefined) {
        const choice = line.choices?.[index]
        if (!choice || !passes(choice)) return false
        log(talks, ['', choice.words, true])
        if (choice.then) manager.run(simulation, memory, choice.then, options)
        if (choice.goto) return show(find(file, choice.goto)!)
      } else if (line.choices) return false
      if (current.line + 1 < card.lines.length) return show(entry, current.line + 1)
      if (card.goto) return show(find(file, card.goto)!)
      delete talks.open[player]
      return true
    }
    return {
      advance,
      begin(target?: Entry) {
        return !current && !!target && show(target)
      },
      start(about: string) {
        return !current && this.begin(cards.find(({ card }) => card.about === about && passes(card)))
      },
      update() {
        if (current && entry) refresh(current, entry.card.lines[current.line]!)
        else if (!current)
          this.begin(
            cards.find((item) => item.card.opens === 'auto' && !flagOf(memory, seen(item)) && passes(item.card)),
          )
      },
    }
  }
  function start(
    simulation: Simulation,
    state: Ticking,
    talks: Talks,
    memory: RuleMemory,
    about: string,
    who?: Who<Subject>,
  ) {
    return turn(simulation, state, talks, memory, who).start(about)
  }
  function openCard(
    simulation: Simulation,
    state: Ticking,
    talks: Talks,
    memory: RuleMemory,
    file: string,
    card: string,
    who?: Who<Subject>,
  ) {
    return turn(simulation, state, talks, memory, who).begin(find(file, card))
  }
  function finish(
    simulation: Simulation,
    talks: Talks,
    memory: RuleMemory,
    file: string,
    card: string,
    owner: string,
    opened: boolean,
    who: Who<Subject>,
  ) {
    const player = who.player ?? 0
    const current = talks.open[player]
    if (opened && current?.owner !== owner) return
    let entry = find(file, opened ? current!.card : card)
    let index = opened ? current!.line + 1 : 0
    if (opened) {
      delete talks.open[player]
      if (entry?.card.lines[index - 1]?.choices) return
    }
    const visited = new Set(opened ? current?.visited : [])
    while (entry) {
      if (!index && visited.has(entry.card.id)) return
      visited.add(entry.card.id)
      setFlag(memory, seen(entry), true)
      for (const line of entry.card.lines.slice(index)) {
        log(talks, [line.speaker ?? '', line.words])
        if (line.then)
          manager.run(simulation, memory, line.then, {
            ...who,
            player,
            tick: gameTick(simulation),
            trigger: 'talk',
            finish: true,
          })
        if (line.choices) return
      }
      index = 0
      entry = entry.card.goto ? find(file, entry.card.goto) : undefined
    }
  }
  function registerActions(read: (event: RuleEvent<Subject>) => Talks) {
    manager.registerCondition('talk.open', (event) => talkHolds(read(event), event.player ?? 0))
    manager.registerAction(
      'talk.start',
      (event, params) => start(event.simulation, event, read(event), event.memory, String(params.about), event),
      actions['talk.start'],
    )
    manager.registerAction(
      'talk.open',
      (event, params) =>
        openCard(event.simulation, event, read(event), event.memory, String(params.file), String(params.card), event),
      actions['talk.open'],
    )
    manager.registerAction(
      'talk.say',
      (event, params) => say(event.simulation, event, read(event), params as Parameters<typeof say>[3]),
      actions['talk.say'],
    )
    manager.registerAction(
      'talk.next',
      (event) => turn(event.simulation, event, read(event), event.memory, event).advance(),
      actions['talk.next'],
      { player: true },
    )
    manager.registerAction(
      'talk.choose',
      (event, params) => turn(event.simulation, event, read(event), event.memory, event).advance(Number(params.index)),
      actions['talk.choose'],
      { player: true },
    )
  }
  return {
    start,
    open: openCard,
    finish,
    say,
    registerActions,
    next(simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, who?: Who<Subject>) {
      return turn(simulation, state, talks, memory, who).advance()
    },
    choose(
      simulation: Simulation,
      state: Ticking,
      talks: Talks,
      memory: RuleMemory,
      index: number,
      who?: Who<Subject>,
    ) {
      return turn(simulation, state, talks, memory, who).advance(index)
    },
    update(simulation: Simulation, state: Ticking, talks: Talks, memory: RuleMemory, who?: Who<Subject>) {
      turn(simulation, state, talks, memory, who).update()
    },
    close(talks: Talks, player = 0) {
      delete talks.open[player]
    },
  }
}
