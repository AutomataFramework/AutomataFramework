import { coreKinds, type ContentSet, type PlayerInput } from '@automataframework/core'

export type ActionSet = { buttons: string[]; sticks: string[] }

// Manifest order, then declaration order in actions. Pad bindings and layouts do not reorder sticks.
export function actionsOf(content: ContentSet): ActionSet {
  const kind = coreKinds.controls
  const actions = content.ids(kind).flatMap((id) => content.get(kind, id).actions)
  const ids = (type: 'button' | 'stick') => actions.filter((action) => action.kind === type).map(({ id }) => id)
  return { buttons: ids('button'), sticks: ids('stick') }
}

const diagonal = Math.SQRT1_2
const directions: [number, number][] = [
  [1, 0],
  [diagonal, diagonal],
  [0, 1],
  [-diagonal, diagonal],
  [-1, 0],
  [-diagonal, -diagonal],
  [0, -1],
  [diagonal, -diagonal],
]

export function movements(stick?: string) {
  const moves: PlayerInput[] = [{ down: [], sticks: {} }]
  if (stick) for (const direction of directions) moves.push({ down: [], sticks: { [stick]: direction } })
  return moves
}

export function candidates(actions: ActionSet, best: (choices: PlayerInput[]) => PlayerInput) {
  const moves = movements(actions.sticks[0])
  const direction = best(moves)
  const presses = actions.buttons
    .slice(0, 12 - moves.length)
    .map((button) => ({ sticks: direction.sticks, down: [button] }))
  return presses.length ? best([direction, ...presses]) : direction
}
