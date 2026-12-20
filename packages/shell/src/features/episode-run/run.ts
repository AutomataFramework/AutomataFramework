import {
  type Edition,
  type Episodes,
  type Result,
  type Seat,
  type Start,
  isOpen,
  nextAfter,
} from '@automataframework/core'
import { firstOpen } from '../preload/guess.ts'

export type EpisodeOptions = {
  /** For a game in episodes: its episodes file and the edition this build plays. */
  episodes?: { file: Episodes; edition: Edition } | undefined
  /** Reads an episode's files if they are not read yet (`loadEpisode`), behind the loading screen; none: all are read. */
  readEpisode?(episode: string, quietly?: boolean, save?: () => string): Promise<Result<void>>
}

type EpisodeSave = { episode?: string; carried?: unknown }

export function createEpisodeRun(options: EpisodeOptions) {
  // A game in episodes knows which one is played and what the one before handed on. Both travel with the save, so a
  // playthrough in one slot never takes another's carry.
  const run = options.episodes
  const firstEpisode = firstOpen(run)
  let episode = firstEpisode
  let carried: unknown
  // True while the episode about to be played is read: the loop steps nothing until its state is made.
  let reading = false
  const readOf = async (which: string | undefined, quietly = false, save?: () => string): Promise<Result<void>> => {
    if (which === undefined || !options.readEpisode) return { ok: true, value: undefined }
    reading = !quietly
    return options.readEpisode(which, quietly, save).finally(() => void (reading = false))
  }
  const nextOpen = () => {
    const next = run && episode !== undefined ? nextAfter(run.file, episode) : undefined
    return next && run && isOpen(run.edition, next) ? next : undefined
  }
  const episodeOf = (about?: EpisodeSave): string | undefined => (run ? (about?.episode ?? firstEpisode) : undefined)
  return {
    controls(carry: () => unknown, resetRetry: () => void, start: () => void) {
      return {
        /** The episode being played, for a game in episodes. */
        episode: (): string | undefined => episode,
        /** True when the episode after this one is open in this edition. */
        canPlayNext: (): boolean => nextOpen() !== undefined,
        /**
         * Starts the next episode with what the won one hands on (`Game.carry`), and autosaves at once, so
         * Continue comes back to it, once its files are read. False when the next one is not open here or cannot be read.
         */
        async nextEpisode(): Promise<boolean> {
          const next = nextOpen()
          if (!next || !(await readOf(next.id)).ok) return false
          carried = carry()
          resetRetry()
          episode = next.id
          start()
          return true
        },
      }
    },
    readOf,
    reading: () => reading,
    episodeOf,
    start(players: number, seed: number, seats: readonly Seat[] | undefined): Start {
      const start: Start = { players, seed }
      if (seats) start.here = seats.flatMap((seat, index) => (seat ? [index] : []))
      if (episode !== undefined) start.episode = episode
      if (carried !== undefined) start.carried = structuredClone(carried)
      return start
    },
    about(): EpisodeSave {
      return run ? { ...(episode === undefined ? {} : { episode }), carried } : {}
    },
    restart(): void {
      episode = firstEpisode
      carried = undefined
    },
    load(about: EpisodeSave): void {
      episode = episodeOf(about)
      carried = about.carried
    },
  }
}
