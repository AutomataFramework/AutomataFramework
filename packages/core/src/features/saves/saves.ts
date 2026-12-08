import { z } from 'zod'
import { type Problem, type Result, fail, ok } from '../../lib/result.ts'
import { problem } from '../content/problems.ts'
import { type State, attach } from '../game/game.ts'
import { serialize } from '../game/serialize.ts'
import { context } from '../context/context.ts'
import { type Entities, restore } from '../world/snapshot.ts'
import { upgrade } from '../upgrade/upgrade.ts'
import { keptPicture, keptPlayed } from './picture.ts'
import { moveForward, moveSaveForward } from './version.ts'

/** Where saves go. The browser's version is `browserStore` in `@automataframework/core/browser`. */
export type KeyValue = {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}

export const slots = ['auto', '1', '2', '3'] as const

const stateSchema = z.looseObject({
  tick: z.number(),
  seed: z.number(),
  players: z.array(z.looseObject({ id: z.number() })),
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
  /** Ticks played over the whole playthrough, counted by the shell; a save without it reads as its `tick`. */
  played: z.unknown().optional(),
  /** A small picture of the game as it was saved: a JPEG or WebP data URL, checked by `keptPicture`. */
  picture: z.unknown().optional(),
})
type SaveFile = z.infer<typeof fileSchema>

const cannotKeep = (): Problem[] => [
  problem(
    'this device',
    1,
    "This device can't keep saves right now.",
    'Free some space or leave private browsing, then try again.',
  ),
]

const known = (slot: string): boolean => (slots as readonly string[]).includes(slot)
const label = (slot: string): string => `save slot ${slot}`

const noSlot = (slot: string): Result<never> =>
  fail([problem(label(slot), 1, `There is no save slot "${slot}".`, `Use one of: ${slots.join(', ')}.`)])

/** A saved state back into a running one: its entities go into the running game's world (`restore`), its game state into its store. */
function rebuild(slot: string, saved: Record<string, unknown>): Result<State<unknown>> {
  const { entities, ...rest } = saved
  // A press, or a checkpoint not yet saved, made before the load never counts after it.
  context().presses = []
  context().checkpoint = false
  const back = restore(context().world, (entities ?? []) as Entities)
  if (!back.ok)
    return fail([
      problem(
        label(slot),
        1,
        `This save has a "${back.missing}" this game no longer has.`,
        'Pick another save, or start a new game.',
      ),
    ])
  // The world and the store go back on, and the store takes the saved `game`.
  return ok(attach(rest as Omit<State<unknown>, 'world' | 'store'>))
}

/**
 * The save slots of one game. `version` is the game's own version (`Game.version`): a save from an older one is moved
 * forward by the game's steps (`addVersionStep`), and one from a newer one is refused.
 */
export function createSaves(store: KeyValue, gameId: string, now: () => number, version = 1) {
  const keyOf = (slot: string): string => `automata:${gameId}:save:${slot}`

  const stored = (slot: string): string | null => {
    try {
      return store.get(keyOf(slot))
    } catch {
      return null
    }
  }

  /** Text to a checked save file for this game, or one plain problem. */
  function parse(slot: string, text: string): Result<SaveFile> {
    const where = label(slot)
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      return fail([
        problem(where, 1, 'This save is damaged and cannot be read.', 'Pick another save, or start a new game.'),
      ])
    }
    const upgraded = upgrade('save', json)
    if (!upgraded.ok) return upgraded
    const checked = fileSchema.safeParse(upgraded.value)
    if (!checked.success)
      return fail([
        problem(where, 1, 'This is not a save this game can read.', 'Pick another save, or start a new game.'),
      ])
    if (checked.data.game !== gameId)
      return fail([problem(where, 1, 'This save is from another game.', 'Import a save made by this game.')])
    // A save from a newer version fails here, so `list`, `read` and `importInto` all leave it out alike.
    const was = checked.data.version ?? 1
    const { game: savedGame, entities } = checked.data.state
    const moved = moveSaveForward(gameId, { game: savedGame, entities: entities ?? [] }, was, version, where)
    if (!moved.ok) return moved
    const carried =
      checked.data.carried === undefined
        ? ok(undefined)
        : moveForward(gameId, 'carry', checked.data.carried, was, version, where)
    if (!carried.ok) return carried
    // The file is now at the running version, so a save brought in and kept is never moved forward twice.
    const { version: _was, carried: _carried, played: rawPlayed, picture: rawPicture, ...rest } = checked.data
    // What a file holds is checked here, on the way in, so a bad play time or picture is dropped and the save reads.
    const played = keptPlayed(rawPlayed)
    const picture = keptPicture(rawPicture)
    return ok({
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
    })
  }

  function put(slot: string, file: SaveFile): Result<true> {
    try {
      store.set(keyOf(slot), JSON.stringify(file))
      return ok(true)
    } catch {
      return fail(cannotKeep())
    }
  }

  /** Writes `file`; when the device refuses it, tries once more without its picture, which is most of its size. */
  function keep(slot: string, file: SaveFile): Result<true> {
    const first = put(slot, file)
    if (first.ok || file.picture === undefined) return first
    const { picture: _picture, ...plain } = file
    return put(slot, plain)
  }

  return {
    /**
     * The slots that hold a save that can be read, in slot order, with each one's play time in ticks and its picture
     * when it has one. A damaged one is left out.
     */
    list(): { slot: string; savedAt: number; tick: number; played: number; picture?: string }[] {
      return slots.flatMap((slot) => {
        const text = stored(slot)
        const file = text === null ? undefined : parse(slot, text)
        if (!file?.ok) return []
        const { savedAt, tick, played, picture } = file.value
        const kept = keptPicture(picture)
        return [
          { slot, savedAt, tick, played: keptPlayed(played) ?? tick, ...(kept === undefined ? {} : { picture: kept }) },
        ]
      })
    },
    /**
     * `about` is the episode being played and what it started with, the ticks played in all, and a picture of the game
     * (`keptPicture` checks it; one that fails is left out). Version 1 and anything not given are left out of the file,
     * so a game that gives none of them writes what it always wrote. When the device refuses the save, it is tried once
     * more without its picture.
     */
    write(
      slot: string,
      state: State<unknown>,
      about: { episode?: string; carried?: unknown; played?: number; picture?: string } = {},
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
    aboutOf(slot: string): { episode?: string; carried?: unknown; played?: number } {
      const text = known(slot) ? stored(slot) : null
      const file = text === null ? undefined : parse(slot, text)
      if (!file?.ok) return {}
      return {
        ...(file.value.episode === undefined ? {} : { episode: file.value.episode }),
        ...(file.value.carried === undefined ? {} : { carried: file.value.carried }),
        played: keptPlayed(file.value.played) ?? file.value.tick,
      }
    },
    read(slot: string): Result<State<unknown>> {
      if (!known(slot)) return noSlot(slot)
      const text = stored(slot)
      if (text === null)
        return fail([problem(label(slot), 1, 'Nothing is saved here yet.', 'Pick a slot that has a save.')])
      const file = parse(slot, text)
      return file.ok ? rebuild(slot, file.value.state) : file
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
    /** Empties `slot`, and only it. An empty slot is fine; an unknown one, or a store that fails, is a plain problem. */
    remove(slot: string): Result<true> {
      if (!known(slot)) return noSlot(slot)
      try {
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
