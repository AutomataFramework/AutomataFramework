import { z } from 'zod'
import { type Problem, type Result, fail, ok } from '../lib/result.ts'
import { problem } from '../kinds/problems.ts'
import type { Seat } from '../input/seats.ts'
import type { Start, State } from '../runtime/game.ts'
import { type Serialized, restoreState, serialize } from '../runtime/serialize.ts'
import { createSimulationHost, type SimulationHost } from '../world/host.ts'
import { newest, upgrade } from '../content/upgrade.ts'
import { type Earlier, type SlotState, createEarlier } from './earlier.ts'
import { keptPicture, keptPlayed } from './picture.ts'
import { moveForward, moveSaveForward, newerVersion } from './version.ts'

export type { Earlier, SlotState } from './earlier.ts'

/** Where saves go. The browser's version is `browserStore` in `@automataframework/core/browser`. */
export type KeyValue = {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}

/** Lists the automatic and numbered save slots. */
export const slots = ['auto', '1', '2', '3'] as const

const stateSchema = z.looseObject({
  tick: z.number(),
  seed: z.number(),
  players: z.array(z.looseObject({ id: z.number() })),
  places: z.number().int().min(1).max(4).optional(),
  outcome: z.union([z.literal('win'), z.literal('lose'), z.null()]),
  game: z.unknown(),
  entities: z.array(z.record(z.string(), z.unknown())).optional(),
})
const fileSchema = z.looseObject({
  format: z.literal(1),
  id: z.string(),
  game: z.string(),
  savedAt: z.number(),
  tick: z.number(),
  state: stateSchema,
  /** The game's own version when it was saved (`Game.version`); a save made before saves had one is version 1. */
  version: z.number().int().positive().optional(),
  /** For a game in episodes: the episode being played, and what the one before handed on (`Game.carry`). */
  episode: z.string().optional(),
  carried: z.unknown().optional(),
  plus: z.object({ cycle: z.number().int().positive(), kept: z.unknown().optional() }).optional(),
  finished: z.literal(true).optional(),
  /** Ticks played over the whole playthrough, counted by the shell; a save without it reads as its `tick`. */
  played: z.unknown().optional(),
  seats: z
    .array(
      z
        .object({
          pad: z.number().int().nonnegative().optional(),
          keys: z.number().int().nonnegative().optional(),
          mouse: z.boolean().optional(),
        })
        .nullable(),
    )
    .max(4)
    .optional()
    .catch(undefined),
  /** A small picture of the game as it was saved: a JPEG or WebP data URL, checked by `keptPicture`. */
  picture: z.unknown().optional(),
})
type SaveFile = z.infer<typeof fileSchema>
type RunAbout = {
  episode?: string
  carried?: unknown
  plus?: NonNullable<Start['plus']>
  finished?: true
  played?: number
}
type Row = Earlier & { slot: string; picture?: string }
const progress = (file: SaveFile) => ({
  ...(file.plus && { plus: file.plus.cycle }),
  ...(file.finished && { finished: file.finished }),
})
/** A parse that failed says whether the save is from a newer version (kept for an update) or damaged. */
type Parsed = { ok: true; value: SaveFile } | { ok: false; problems: Problem[]; newer: boolean }

const cannotKeep = (): Problem[] => [
  problem(
    'this device',
    1,
    "This device can't keep saves right now.",
    'Free some space or leave private browsing, then try again.',
  ),
]

const refused = (where: string, message: string, fix: string): Parsed => ({
  ok: false,
  problems: [problem(where, 1, message, fix)],
  newer: false,
})

const known = (slot: string): boolean => (slots as readonly string[]).includes(slot)
const label = (slot: string): string => `save slot ${slot}`

const damaged = (slot: string): Parsed =>
  refused(label(slot), 'This save is damaged and cannot be read.', 'Pick another save, or start a new game.')

const noSlot = (slot: string): Result<never> =>
  fail([problem(label(slot), 1, `There is no save slot "${slot}".`, `Use one of: ${slots.join(', ')}.`)])

/** A saved state back into a running one (`restoreState`): its things into the running game's world. */
function rebuild(slot: string, saved: Record<string, unknown>, own: SimulationHost): Result<State<unknown>> {
  // A press, or a checkpoint not yet saved, made before the load never counts after it (`restoreState` sees to it).
  const back = restoreState(saved as Serialized<unknown>, own)
  if (!back.ok)
    return fail([
      problem(
        label(slot),
        1,
        `This save has a "${back.missing}" this game no longer has.`,
        'Pick another save, or start a new game.',
      ),
    ])
  return ok(back.state)
}

/**
 * The save slots of one game. `version` is the game's own version (`Game.version`): a save from an older one is moved
 * forward by the plan's version steps, and one from a newer one is refused.
 * @param store - Storage for save data.
 * @param gameId - Game namespace for slots.
 * @param now - Clock used to date saves.
 * @param version - Game save format version.
 * @param host - Host associated with the saves.
 */
export function createSaves(
  store: KeyValue,
  gameId: string,
  now: () => number,
  version = 1,
  host = createSimulationHost(),
) {
  const looking = createSimulationHost('save preview')
  host.children.add(looking)
  const keyOf = (slot: string): string => `automata:${gameId}:save:${slot}`

  const stored = (slot: string): string | null => {
    try {
      return store.get(keyOf(slot))
    } catch {
      return null
    }
  }

  /**
   * Text to a checked save file for this game, or one plain problem that says whether it is newer or damaged. A
   * version step that throws makes the save damaged: no read, list or question ever throws on a save's account.
   */
  function parse(slot: string, text: string): Parsed {
    try {
      return parseWhole(slot, text)
    } catch {
      return damaged(slot)
    }
  }

  function parseWhole(slot: string, text: string): Parsed {
    const where = label(slot)
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      return damaged(slot)
    }
    const upgrades = host.plan?.kinds.get('save')?.upgrades
    const upgraded = upgrade('save', json, upgrades)
    if (!upgraded.ok) {
      const format = (json as { format?: unknown } | null)?.format
      return { ...upgraded, newer: Number.isInteger(format) && (format as number) > newest(upgrades) }
    }
    // A newer version of this game may have changed what a save holds, so it is newer before its shape is checked.
    const { game: savedFor, version: savedAt } = upgraded.value as { game?: unknown; version?: unknown }
    if (savedFor === gameId && Number.isInteger(savedAt) && (savedAt as number) > version)
      return { ...newerVersion(where), newer: true }
    const checked = fileSchema.safeParse(upgraded.value)
    if (!checked.success)
      return refused(where, 'This is not a save this game can read.', 'Pick another save, or start a new game.')
    if (checked.data.game !== gameId)
      return refused(where, 'This save is from another game.', 'Import a save made by this game.')
    // A save from a newer version fails here, so `list`, `read` and `importInto` all leave it out alike.
    const was = checked.data.version ?? 1
    const { game: savedGame, entities } = checked.data.state
    const moved = moveSaveForward(
      host.plan?.versions ?? [],
      { game: savedGame, entities: entities ?? [] },
      was,
      version,
      where,
    )
    if (!moved.ok) return { ...moved, newer: true }
    const carried =
      checked.data.carried === undefined
        ? ok(undefined)
        : moveForward(host.plan?.versions ?? [], 'carry', checked.data.carried, was, version, where)
    if (!carried.ok) return { ...carried, newer: true }
    const plus = checked.data.plus
    if (plus?.kept !== undefined) {
      const kept = moveForward(host.plan?.versions ?? [], 'plus', plus.kept, was, version, where)
      if (!kept.ok) return { ...kept, newer: true }
      plus.kept = kept.value
    }
    // The file is now at the running version, so a save brought in and kept is never moved forward twice.
    const { version: _was, carried: _carried, played: rawPlayed, picture: rawPicture, ...rest } = checked.data
    // What a file holds is checked here, on the way in, so a bad play time or picture is dropped and the save reads.
    const played = keptPlayed(rawPlayed)
    const picture = keptPicture(rawPicture)
    return {
      ok: true,
      value: {
        ...rest,
        ...(version === 1 ? {} : { version }),
        ...(carried.value === undefined ? {} : { carried: carried.value }),
        ...(played === undefined ? {} : { played }),
        ...(picture === undefined ? {} : { picture }),
        // A save at the running version keeps its entities as they were, absent when absent.
        state:
          was === version
            ? checked.data.state
            : { ...checked.data.state, game: moved.value.game, entities: moved.value.entities },
      },
    }
  }

  function put(slot: string, file: SaveFile): Result<true> {
    try {
      store.set(keyOf(slot), JSON.stringify(file))
      return ok(true)
    } catch {
      return fail(cannotKeep())
    }
  }

  const stateOf = (slot: string): SlotState => {
    const text = known(slot) ? stored(slot) : null
    if (text === null) return 'empty'
    const file = parse(slot, text)
    if (file.ok) return 'reads'
    return file.newer ? 'newer' : 'damaged'
  }

  const earlier = createEarlier({
    keyOf,
    get: (key) => store.get(key),
    set: (key, value) => store.set(key, value),
    remove: (key) => store.remove(key),
    stateOf,
    about(slot, text): Earlier | undefined {
      const file = parse(slot, text)
      if (!file.ok) return undefined
      return {
        ...progress(file.value),
        savedAt: file.value.savedAt,
        tick: file.value.tick,
        played: keptPlayed(file.value.played) ?? file.value.tick,
      }
    },
    cannotKeep,
  })

  /**
   * Writes `file`, the slot's present save moved first to its earlier key when it reads (one read of the slot); when
   * the device refuses the new save, tries once more without its picture, which is most of its size.
   */
  function keep(slot: string, file: SaveFile): Result<true> {
    const present = stored(slot)
    earlier.keep(slot, present, present !== null && parse(slot, present).ok)
    const first = put(slot, file)
    if (first.ok || file.picture === undefined) return first
    const { picture: _picture, ...plain } = file
    return put(slot, plain)
  }

  function list(): Row[] {
    return slots.flatMap((slot) => {
      const text = stored(slot)
      const file = text === null ? undefined : parse(slot, text)
      if (!file?.ok) return []
      const { savedAt, tick, played, picture } = file.value
      const kept = keptPicture(picture)
      return [
        {
          ...progress(file.value),
          slot,
          savedAt,
          tick,
          played: keptPlayed(played) ?? tick,
          ...(kept === undefined ? {} : { picture: kept }),
        },
      ]
    })
  }

  return {
    /**
     * The slots that hold a save that can be read, in slot order, with each one's play time in ticks and its picture
     * when it has one. A damaged one is left out.
     */
    list,
    /** Why the slot's newest save cannot be read (`'newer'` or `'damaged'`), or `'reads'`, or `'empty'`. */
    stateOf,
    /** The save before the newest, offered only when the newest is damaged and that one reads. */
    earlierOf: earlier.earlierOf,
    /**
     * What can be played: `list()`, and for each slot whose newest is damaged with an earlier save that reads, a row
     * with that save's details and `earlier: true` (no picture), in slot order.
     */
    playable(): (Row & { earlier?: true })[] {
      const reading = list()
      return slots.flatMap<Row & { earlier?: true }>((slot) => {
        const row = reading.find((each) => each.slot === slot)
        if (row) return [row]
        const before = earlier.earlierOf(slot)
        return before ? [{ slot, ...before, earlier: true as const }] : []
      })
    },
    /** Puts the earlier save back over a damaged newest; one plain problem, changing nothing, when it cannot. */
    restoreEarlier: (slot: string): Result<true> => (known(slot) ? earlier.restore(slot) : noSlot(slot)),
    /**
     * `about` is the episode being played and what it started with, the ticks played in all, and a picture of the game
     * (`keptPicture` checks it; one that fails is left out). Version 1 and anything not given are left out of the file,
     * so a game that gives none of them writes what it always wrote. When the device refuses the save, it is tried once
     * more without its picture.
     */
    write(
      slot: string,
      state: State<unknown>,
      about: RunAbout & { picture?: string; seats?: readonly Seat[] } = {},
    ): Result<true> {
      const { episode, carried } = about
      if (!known(slot)) return noSlot(slot)
      const played = keptPlayed(about.played)
      const picture = keptPicture(about.picture)
      return keep(slot, {
        format: 1,
        id: `${gameId}-${slot}`,
        game: gameId,
        savedAt: now(),
        tick: state.tick,
        state: serialize(state),
        ...(about.plus && { plus: about.plus }),
        ...(about.finished && { finished: about.finished }),
        ...(about.seats ? { seats: [...about.seats] } : {}),
        ...(version === 1 ? {} : { version }),
        ...(episode === undefined ? {} : { episode }),
        ...(carried === undefined ? {} : { carried }),
        ...(played === undefined ? {} : { played }),
        ...(picture === undefined ? {} : { picture }),
      })
    },
    /**
     * The episode the slot's save was made in, what that episode started with (at the running version) and the ticks
     * played in all; empty when the slot holds no save that reads.
     */
    aboutOf(slot: string): RunAbout & { seats?: Seat[] } {
      const text = known(slot) ? stored(slot) : null
      const file = text === null ? undefined : parse(slot, text)
      if (!file?.ok) return {}
      return {
        ...(file.value.episode === undefined ? {} : { episode: file.value.episode }),
        ...(file.value.carried === undefined ? {} : { carried: file.value.carried }),
        ...(file.value.plus && { plus: { cycle: file.value.plus.cycle, kept: file.value.plus.kept } }),
        ...(file.value.finished && { finished: file.value.finished }),
        ...(file.value.seats ? { seats: file.value.seats as Seat[] } : {}),
        played: keptPlayed(file.value.played) ?? file.value.tick,
      }
    },
    /** Loads into `own`, replacing its world. Without one, a private host keeps the running game as it is. */
    read(slot: string, own = looking): Result<State<unknown>> {
      if (!known(slot)) return noSlot(slot)
      const text = stored(slot)
      if (text === null)
        return fail([problem(label(slot), 1, 'Nothing is saved here yet.', 'Pick a slot that has a save.')])
      const file = parse(slot, text)
      if (host.plan) own.plan ??= host.plan
      return file.ok ? rebuild(slot, file.value.state, own) : file
    },
    /** The slot's save as plain JSON text, for a person to keep; empty when the slot holds nothing. */
    exportSlot(slot: string): string {
      return known(slot) ? (stored(slot) ?? '') : ''
    },
    /** Checks `text` first and writes only if it is a save of this game at a format this game knows. */
    importInto(slot: string, text: string): Result<true> {
      if (!known(slot)) return noSlot(slot)
      const file = parse(slot, text)
      return file.ok ? keep(slot, { ...file.value, id: `${gameId}-${slot}` }) : file
    },
    /** Empties `slot` and its earlier save, and only them. An empty slot is fine; an unknown one, or a store that fails, is a plain problem. */
    remove(slot: string): Result<true> {
      if (!known(slot)) return noSlot(slot)
      try {
        earlier.forget(slot) // first: a store that refuses half way leaves a save with no earlier one, never the other way
        store.remove(keyOf(slot))
        return ok(true)
      } catch {
        return fail([problem(label(slot), 1, 'This save could not be deleted right now.', 'Try again.')])
      }
    },
    canStore(): boolean {
      const key = `automata:${gameId}:probe`
      try {
        store.set(key, '1')
        store.remove(key)
        return true
      } catch {
        return false
      }
    },
  }
}
