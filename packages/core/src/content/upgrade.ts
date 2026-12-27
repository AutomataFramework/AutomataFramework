import { type Result, fail, ok } from '../lib/result.ts'
import { problem } from '../kinds/problems.ts'
import { isObject } from '../lib/json.ts'
import { type Upgrades, stepForward } from '../world/versions.ts'

/** The newest format these steps reach: one past the last step, or 1 when there are none. */
export const newest = (steps: Upgrades = {}): number =>
  Math.max(1, ...Object.keys(steps).map((from) => Number(from) + 1))

/**
 * Runs every step from the file's format to the newest. Upgrading a file that is already newest changes nothing.
 * @param kind - Name of the content kind.
 * @param file - File data to upgrade.
 * @param steps - Migrations indexed by version.
 */
export function upgrade(kind: string, file: unknown, steps: Upgrades = {}): Result<unknown> {
  const where = `a ${kind} file`
  if (!isObject(file) || typeof file.format !== 'number' || !Number.isInteger(file.format) || file.format < 0)
    return fail([
      problem(where, 1, `This is not a ${kind} file: it has no format number.`, `Use a file this game made.`),
    ])
  const last = newest(steps)
  if (file.format > last)
    return fail([
      problem(
        where,
        1,
        `This ${kind} file is from a newer version (format ${file.format}) than this game knows (format ${last}).`,
        'Update the game, then try again.',
      ),
    ])
  const { file: current, stuckAt } = stepForward(file, file.format, last, steps)
  if (stuckAt !== undefined)
    return fail([
      problem(
        where,
        1,
        `This ${kind} file is at format ${file.format} and there is no way to bring format ${stuckAt} up to ${stuckAt + 1}.`,
        'Use a newer file, or ask for the missing step to be added.',
      ),
    ])
  return ok(current)
}
