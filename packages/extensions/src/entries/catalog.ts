import { life } from './life.ts'
import { levels } from './levels.ts'
import { compass, goals } from './goals.ts'
import { paths } from './paths.ts'
import { brains } from './brains.ts'
import { items } from './items.ts'
import { skills } from './skills.ts'
import { trade } from './trade.ts'
import { stats } from './stats.ts'
import { maps } from './maps.ts'
import { talk } from './talk.ts'
import { director } from './director.ts'
import { sequences } from './sequences.ts'
import { journal } from './journal.ts'
import { tips } from './tips.ts'
import { difficulty } from './difficulty.ts'

/** Lists the built-in gameplay extensions. */
export const catalog = [
  life,
  levels,
  goals,
  compass,
  paths,
  brains,
  items,
  skills,
  trade,
  stats,
  maps,
  talk,
  sequences,
  director,
  journal,
  tips,
  difficulty,
]
