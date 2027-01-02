import { module2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'
import { createFeel, defineGame, gameTick, group } from '@automataframework/core'
import { brains } from '@automataframework/extensions/brains'
import { goals } from '@automataframework/extensions/goals'
import { items } from '@automataframework/extensions/items'
import { journal } from '@automataframework/extensions/journal'
import { canAutosave, levels } from '@automataframework/extensions/levels'
import { life } from '@automataframework/extensions/life'
import { maps } from '@automataframework/extensions/maps'
import { paths } from '@automataframework/extensions/paths'
import { sequenceHolds, sequences as scenes } from '@automataframework/extensions/sequences'
import { talk, talkHolds } from '@automataframework/extensions/talk'
import { trade } from '@automataframework/extensions/trade'
import { deskOf } from './desk.ts'
import { lookAround, moveDetectives, passGate } from './detective.ts'
import { drawing } from './draw/draw.ts'
import {
  aim,
  arrive,
  endCase,
  followEye,
  grace,
  keepNotes,
  midnight,
  moveEye,
  openCase,
  playSounds,
  runEvening,
} from './evening.ts'
import { movePeople } from './people.ts'
import { type CaseFile, Moments, detective, eye, newCase } from './things.ts'

export const extensions = [life, levels, goals, journal, talk, paths, brains, items, trade, maps, scenes]

// Find out who stole the chime of the town clock, before the midnight ferry sails.
export const stolenHour = defineGame<[], CaseFile>({
  modules: [module2D({ shading: 'lit', pixelArt: true }), lightModule2D(), createFeel()],
  traits: [detective, eye],
  start: newCase,
  /** What the page asks for: the next line, a choice, a purchase, a pin on the map or an item in the hand. */
  command(simulation, command, player) {
    if (command.name === 'items.use' || command.name === 'equipment.equip') simulation.trigger(Moments.equip, {})
    deskOf(simulation).rules.command(simulation, simulation.game.rules, command, { tick: gameTick(simulation), player })
  },
  holds(state, player) {
    // The page gives a state that cannot be written, and these two readers ask for one that can.
    const { talks, sequences } = state.game as CaseFile
    return talkHolds(talks, player) || sequenceHolds(sequences, player)
  },
  canAutosave: (simulation) => canAutosave(simulation.state),
  /** The mayor holds the ferry a little for a detective who ran out of time. */
  retry(checkpoint, lost) {
    if (lost.time >= midnight) checkpoint.time = Math.min(checkpoint.time, midnight - grace)
    return checkpoint
  },
  systems: {
    onStart: [openCase, followEye],
    onTick: [
      runEvening,
      movePeople,
      moveDetectives,
      lookAround,
      passGate,
      arrive,
      keepNotes,
      endCase,
      playSounds,
      group('camera', [moveEye, aim], { phase: 'late' }),
    ],
    onPrepare: drawing,
  },
})
