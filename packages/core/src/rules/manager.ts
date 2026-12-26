import type { ActionCall, GameAction, SimulationView, Subject as Actor } from '../engine/types.ts'
import { soundAction } from '../game-actions/actions.ts'
import { subjectDistance } from '../game-actions/near.ts'
import { gameTick } from '../numbers/timers.ts'
import { Events, observe } from '../engine/keys.ts'
import type { EventKey, Observer, Simulation } from '../engine/types.ts'
import { ZodType, strictObject } from 'zod'
import { rumble } from '../requests/player-feedback.ts'
import { notice } from '../requests/popups.ts'
import { hostOf, type Command, type FiredRule, type SimulationHost } from '../world/host.ts'
import {
  type RuleMemory,
  addItem,
  addQuality,
  flagOf,
  itemCountOf,
  qualityOf,
  removeItem,
  setFlag,
  setQuality,
  writeFact,
} from './memory.ts'
import {
  type Rule,
  type RuleAction,
  type WrittenAction,
  type WrittenCondition,
  type WrittenRule,
  nameParts,
  ruleSchema,
} from './schema.ts'

export type { FiredRule } from '../world/host.ts'
export const firedRules = (own: SimulationHost): readonly FiredRule[] => own.rules
/** Call in init to start a new history when reusing the same context. */
export function clearFiredRules(own: SimulationHost): void {
  own.rules.length = 0
}

type ParametersByName = Record<string, unknown>
export type RuleOptions<Subject = undefined> = {
  player?: number
  tick: number
  subject?: Subject
  params?: ParametersByName
  view?: Simulation | SimulationView
  mode?: 'best' | 'all'
}
export type RuleEvent<Subject = undefined> = RuleOptions<Subject> & { trigger: string; memory: RuleMemory }
type Hook<Subject, Result> = (event: RuleEvent<Subject>, params: ParametersByName) => Result

function registered<Value>(table: Map<string, Value>, kind: string, name: string): Value {
  const value = table.get(name)
  if (value === undefined) throw new Error(`Register the ${kind} "${name}" first.`)
  return value
}

function matches<Subject>(
  test: WrittenCondition,
  event: RuleEvent<Subject>,
  conditions: Map<string, Hook<Subject, boolean>>,
): boolean {
  if (test.type === 'near') {
    const found = event.view && subjectDistance(event.view, test.who, test.target, event.player)
    return found !== undefined && found <= test.within
  }
  const { name } = test
  const { memory } = event
  switch (test.type) {
    case 'custom':
      return registered(conditions, 'condition', name)(event, test.params ?? {})
    case 'flag':
      return flagOf(memory, name) === test.value
    case 'item': {
      const count = itemCountOf(memory, name)
      return (
        (test.atLeast === undefined || count >= test.atLeast) && (test.atMost === undefined || count <= test.atMost)
      )
    }
    case 'quality': {
      const fact = qualityOf(memory, name)
      if (test.is === '==') return fact === test.value
      if (test.is === '!=') return fact !== test.value
      if (typeof fact !== 'number' || typeof test.value !== 'number') return false
      switch (test.is) {
        case '>=':
          return fact >= test.value
        case '>':
          return fact > test.value
        case '<=':
          return fact <= test.value
        case '<':
          return fact < test.value
      }
    }
  }
}

type RegisteredAction<Subject> = {
  definition?: GameAction
  presentation: boolean
  player: boolean
  run: (event: RuleEvent<Subject> & { simulation: Simulation }, params: ParametersByName) => void
  params: ZodType | undefined
}

function run<Subject>(
  action: WrittenAction,
  event: RuleEvent<Subject> & { simulation: Simulation },
  actions: Map<string, RegisteredAction<Subject>>,
  finish = false,
): void {
  if (action.type === 'notice') return notice(event.simulation, action.words, { ...action, player: event.player })
  if (action.type === 'rumble') return rumble(event.simulation, action.strength, action.milliseconds)
  const { name } = action
  const { memory } = event
  switch (action.type) {
    case 'custom': {
      const definition = actions.get(name)?.definition ?? event.simulation.plan.actions.get(name)
      if (!definition) return registered(actions, 'action', name).run(event, action.params ?? {})
      const { subject, player, simulation } = event
      const call: ActionCall = {
        own: {},
        ...(player !== undefined && { player }),
        ...((typeof subject === 'string' || typeof subject === 'number') && { subject: subject as Actor }),
      }
      const params = definition.params.parse(action.params ?? {})
      if (finish && definition.finish) return definition.finish(simulation, params, call)
      if (definition.run(simulation, params, call) === 'running')
        throw Error('Action "' + name + '" cannot keep running in a rule.')
      return
    }
    case 'setQuality':
      return setQuality(memory, name, action.value)
    case 'addQuality':
      return addQuality(memory, name, action.by)
    case 'setFlag':
      return setFlag(memory, name, action.value)
    case 'addItem':
      return addItem(memory, name, action.count)
    case 'removeItem':
      return removeItem(memory, name, action.count)
  }
}

function presentationOnly<Subject>(action: RuleAction, actions: Map<string, RegisteredAction<Subject>>): boolean {
  if (action.type === 'notice') return true
  return action.type === 'custom' && actions.get(action.name)?.presentation === true
}

function ready(rule: Rule, memory: RuleMemory, tick: number): boolean {
  if (rule.repeat === 'always' || !Object.hasOwn(memory.fired, rule.id)) return true
  return rule.repeat === 'cooldown' && tick - (memory.fired[rule.id] ?? 0) >= (rule.cooldownTicks ?? 0)
}

/** The registry holds definitions only. Each game state supplies its own facts and repeat history. */
export function createRuleManager<Subject = undefined>() {
  const triggers = new Map<string, Rule[]>()
  const events = new Map<string, EventKey<unknown>>(Object.values(Events).map((key) => [key.name, key]))
  const conditions = new Map<string, Hook<Subject, boolean>>()
  const actions = new Map<string, RegisteredAction<Subject>>()
  const refused = new Set<string>()
  const ids = new Set<string>()
  const listeners = new Map<string, ((event: RuleEvent<Subject> & { simulation: Simulation }) => void)[]>()

  function rulesOf(trigger: string): Rule[] {
    if (!triggers.has(trigger) && events.has(trigger)) triggers.set(trigger, [])
    return registered(triggers, 'trigger', trigger)
  }

  function addRules(source: readonly WrittenRule[] | { rules: readonly WrittenRule[] }): void {
    const rules = ('rules' in source ? source.rules : source).map((rule) => ruleSchema.parse(nameParts(rule)))
    const batch = new Set<string>()
    for (const rule of rules) {
      rulesOf(rule.trigger)
      if (ids.has(rule.id) || batch.has(rule.id)) throw new Error(`The rule id "${rule.id}" is already in use.`)
      for (const action of rule.then)
        if (action.type === 'custom') actions.get(action.name)?.params?.parse(action.params ?? {})
      batch.add(rule.id)
    }
    // Stable sorts keep equal actions in array order and equal rules in registration order.
    for (const rule of rules) {
      ids.add(rule.id)
      rule.then.sort((first, second) => (first.order ?? 0) - (second.order ?? 0))
      registered(triggers, 'trigger', rule.trigger).push(rule)
    }
    for (const trigger of new Set(rules.map((rule) => rule.trigger)))
      registered(triggers, 'trigger', trigger).sort(
        (first, second) => second.when.length - first.when.length || (second.priority ?? 0) - (first.priority ?? 0),
      )
  }

  const manager = {
    registerGameAction(definition: GameAction) {
      const { name, params } = definition
      actions.set(name, {
        definition,
        params,
        player: false,
        presentation: false,
        run(event, values) {
          run({ type: 'custom', name, params: values }, event, actions)
        },
      })
    },
    gameActions() {
      return [...actions.values()].flatMap(({ definition }) => (definition ? [definition] : []))
    },
    gameAction(simulation: Simulation, name: string) {
      return actions.get(name)?.definition ?? simulation.plan.actions.get(name)
    },
    hasAction(name: string) {
      return actions.has(name)
    },
    /**
     * Required before adding or firing rules, except for the built-in events. A second registration keeps the existing
     * rules. Give an event to fire its rules when it is triggered, or a name to call `fire` yourself.
     */
    registerTrigger(trigger: string | EventKey<unknown>): void {
      const name = typeof trigger === 'string' ? trigger : trigger.name
      if (typeof trigger !== 'string') {
        const known = events.get(name)
        if (known && known !== trigger) throw new Error(`Another event is called "${name}". Give one another name.`)
        events.set(name, trigger)
      }
      if (!triggers.has(name)) triggers.set(name, [])
    },
    /** List these in `observers` of `defineGame`, after registering the game's own events. */
    observers(
      memory: (simulation: Simulation) => RuleMemory,
      subject?: (simulation: Simulation) => Subject,
    ): Observer<unknown>[] {
      return [...events.values()].map((key) =>
        observe(key, (simulation, payload, target) => {
          if (!triggers.get(key.name)?.length && !listeners.has(key.name)) return
          const player = (payload as { player?: number } | undefined)?.player
          const options = {
            ...(subject && { subject: subject(simulation) }),
            params: {
              ...(typeof payload === 'object' ? payload : {}),
              ...(target !== undefined && { entity: target }),
            },
            tick: gameTick(simulation),
            ...(player !== undefined && { player }),
          }
          manager.fire(simulation, memory(simulation), key.name, options)
        }),
      )
    },
    onTrigger(name: string, listener: (event: RuleEvent<Subject> & { simulation: Simulation }) => void) {
      if (!triggers.has(name)) triggers.set(name, [])
      listeners.set(name, [...(listeners.get(name) ?? []), listener])
    },
    registerCondition(name: string, test: Hook<Subject, boolean>): void {
      conditions.set(name, test)
    },
    registerAction(
      name: string,
      action: RegisteredAction<Subject>['run'],
      params?: ZodType | Record<string, ZodType>,
      options?: { player?: true; presentation?: true },
    ): void {
      const schema = params && !(params instanceof ZodType) ? strictObject(params) : params
      actions.set(name, {
        presentation: options?.presentation === true,
        run: action,
        params: schema,
        player: options?.player === true,
      })
    },
    command(
      simulation: Simulation,
      memory: RuleMemory,
      { name, params = {} }: Command,
      options: RuleOptions<Subject> & { player: number },
    ): boolean {
      const action = actions.get(name)
      if (!action?.player || (action.params && !action.params.safeParse(params).success)) {
        if (!refused.has(name)) console.warn(`Refused player command "${name}".`)
        refused.add(name)
        return false
      }
      action.run({ ...options, simulation, trigger: 'command', memory }, params)
      return true
    },
    test(memory: RuleMemory, tests: readonly WrittenCondition[], options: RuleOptions<Subject>): boolean {
      const event = { ...options, trigger: '', memory }
      return tests.every((condition) => matches(condition, event, conditions))
    },
    run(
      simulation: Simulation,
      memory: RuleMemory,
      list: readonly WrittenAction[],
      options: RuleOptions<Subject> & { trigger?: string; finish?: boolean },
    ): void {
      for (const action of list)
        if (action.type === 'custom')
          (simulation.plan.actions.get(action.name) ?? registered(actions, 'action', action.name)).params?.parse(
            action.params ?? {},
          )
      const event = { ...options, simulation, trigger: options.trigger ?? '', memory }
      for (const action of list.toSorted((first, second) => (first.order ?? 0) - (second.order ?? 0)))
        run(action, event, actions, options.finish)
    },
    addRule(rule: WrittenRule): void {
      addRules([rule])
    },
    addRules,
    fire(simulation: Simulation, memory: RuleMemory, trigger: string, options: RuleOptions<Subject>): string[] {
      const { tick } = options
      if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError('Use a whole tick of zero or more.')
      const event = { ...options, simulation, view: simulation, trigger, memory }
      for (const listener of listeners.get(trigger) ?? []) listener(event)
      const selected: Rule[] = []
      for (const rule of rulesOf(trigger)) {
        if (!ready(rule, memory, tick) || !rule.when.every((test) => matches(test, event, conditions))) continue
        for (const action of rule.then)
          if (action.type === 'custom' && !simulation.plan.actions.has(action.name))
            registered(actions, 'action', action.name)
        selected.push(rule)
        if (options.mode !== 'all') break
      }
      const fired: string[] = []
      for (const rule of selected) {
        // A previous action may itself have fired another selected rule.
        if (!ready(rule, memory, tick)) continue
        if (rule.repeat !== 'always' || !rule.then.every((action) => presentationOnly(action, actions)))
          writeFact(memory.fired, rule.id, tick)
        fired.push(rule.id)
        const log = hostOf(simulation.state).rules
        log.unshift({ tick, ruleId: rule.id, trigger })
        if (log.length > 20) log.pop()
        for (const action of rule.then) run(action, event, actions)
      }
      return fired
    },
  }
  manager.registerGameAction(soundAction)
  return manager
}

export type RuleManager<Subject = undefined> = ReturnType<typeof createRuleManager<Subject>>
