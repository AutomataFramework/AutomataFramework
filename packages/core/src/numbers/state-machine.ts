// State, with Pushdown Automata (Game Programming Patterns, "State"): a stack of states, the top one running. Parents
// make it hierarchical; two machines with two stacks on one thing make it concurrent. The stack is a plain list of
// state names that the caller owns and this changes in place, so a game keeps it in its state or a trait and saves,
// hashes and replays hold it. Nothing about a machine is kept anywhere else.

/** One state: its parent's name, and what runs as it is entered, each tick while on top, as it is left, on an event. */
export type StateDefinition<Subject, Event = string> = {
  parent?: string
  enter?(subject: Subject): void
  update?(subject: Subject): void
  leave?(subject: Subject): void
  /** True when this state took the event; otherwise it goes on up to the parent. */
  handle?(event: Event, subject: Subject): boolean
}

/** Manages a stack of states and dispatches events to the active one. */
export type StateMachine<Subject, Event = string> = {
  /** Enters `name` on top; the state under it is paused (nothing runs on it). */
  push(stack: string[], name: string, subject: Subject): void
  /** Leaves the top, and the one under it carries on. The last state is never popped: false, and nothing changes. */
  pop(stack: string[], subject: Subject): boolean
  /** Pops until `name` is on top; false, and nothing changes, when `name` is not in the stack. */
  popTo(stack: string[], name: string, subject: Subject): boolean
  /** Leaves the top and enters `name` in its place. */
  replace(stack: string[], name: string, subject: Subject): void
  /** Runs the top state's `update`, after its parents' (outermost first). */
  update(stack: readonly string[], subject: Subject): void
  /** Offers `event` to the top, then its parent, and on up; stops at the first that takes it. */
  handle(stack: readonly string[], event: Event, subject: Subject): boolean
  top(stack: readonly string[]): string | undefined
  /** True when the top is `name` or has it as a parent at any depth. */
  isIn(stack: readonly string[], name: string): boolean
}

/**
 * A machine over the states in `states`, by name. A parent that is not there, or a parent chain that loops, throws.
 * @param states - State behaviours indexed by name.
 */
export function stateMachine<Subject, Event = string>(
  states: Record<string, StateDefinition<Subject, Event>>,
): StateMachine<Subject, Event> {
  const known = Object.keys(states)
  const named = (name: string): StateDefinition<Subject, Event> => {
    const found = Object.hasOwn(states, name) ? states[name] : undefined
    if (!found) throw new Error(`There is no state "${name}". The states are: ${known.join(', ')}.`)
    return found
  }
  /** `name` and its parents, innermost first. */
  const chain = (name: string): string[] => {
    const names = [name]
    for (let parent = named(name).parent; parent !== undefined; parent = named(parent).parent) {
      if (names.includes(parent))
        throw new Error(
          `The parents of "${name}" loop at "${parent}" (${[...names, parent].join(', ')}): a parent chain must end.`,
        )
      names.push(parent)
    }
    return names
  }
  const chains = new Map(known.map((name) => [name, chain(name)]))
  const chainOf = (name: string): string[] => chains.get(name) ?? chain(name)

  const enter = (stack: string[], name: string, subject: Subject): void => {
    const state = named(name)
    stack.push(name)
    state.enter?.(subject)
  }
  const leaveTop = (stack: string[], subject: Subject): void => {
    const name = stack.at(-1)
    if (name === undefined) return
    named(name).leave?.(subject)
    stack.pop()
  }

  return {
    push: enter,
    pop(stack, subject) {
      if (stack.length < 2) return false
      leaveTop(stack, subject)
      return true
    },
    popTo(stack, name, subject) {
      named(name)
      if (!stack.includes(name)) return false
      while (stack.at(-1) !== name) leaveTop(stack, subject)
      return true
    },
    replace(stack, name, subject) {
      named(name)
      leaveTop(stack, subject)
      enter(stack, name, subject)
    },
    update(stack, subject) {
      const name = stack.at(-1)
      if (name === undefined) return
      for (const one of chainOf(name).toReversed()) named(one).update?.(subject)
    },
    handle(stack, event, subject) {
      const name = stack.at(-1)
      if (name === undefined) return false
      return chainOf(name).some((one) => named(one).handle?.(event, subject) === true)
    },
    top: (stack) => stack.at(-1),
    isIn(stack, name) {
      const top = stack.at(-1)
      return top !== undefined && chainOf(top).includes(name)
    },
  }
}
