import { universe } from 'koota'

const warnAt = 12

/** Koota keeps the list of open worlds itself, and its own error at the limit names nobody. */
export function checkOpenWorlds(nameOf: (world: object) => string, next: string): void {
  const open = universe.worlds.filter((world) => world !== null)
  const { maxWorlds } = universe.worldIndex
  const holders = () => open.map(nameOf).join(', ')
  if (open.length >= maxWorlds)
    throw Error(
      `${next} needs a world, but all ${maxWorlds} are open. Call destroy() on one that is finished. They belong to: ${holders()}.`,
    )
  if (open.length + 1 === warnAt)
    console.warn(
      `${warnAt} of ${maxWorlds} worlds are open. Call destroy() on simulations that are finished. They belong to: ${holders()}, ${next}.`,
    )
}
