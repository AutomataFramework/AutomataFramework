import type { ActionCall, GameAction, RuleEvent, RuleOptions, Subject as Actor } from '../engine/types.ts'
import { soundAction } from '../game-actions/actions.ts'
import { evaluate } from './conditions.ts'
import { matchesFilter } from './filter.ts'
import type { WorldStateFile } from '../rule-content/world.ts'
import { clamp } from '../numbers/numbers.ts'
import type { RuleTrace } from '../world/host.ts'
import { gameTick } from '../numbers/timers.ts'
import { Events, observe } from '../engine/keys.ts'
import type { EventKey, Observer, Simulation } from '../engine/types.ts'
import { ZodType, strictObject } from 'zod'
import { rumble } from '../requests/player-feedback.ts'
import { notice } from '../feedback-requests/popups.ts'
import { hostOf, type Command, type FiredRule, type SimulationHost } from '../world/host.ts'
import {
  type RuleMemory,
  createRuleMemory,
  addItem,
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
} from '../rule-content/schema.ts'

export type { FiredRule } from '../world/host.ts'
const listenersKey = Symbol('rule listeners')
type RuleListener = (trace: RuleTrace) => void
function listening(own: SimulationHost) {
  return own.parts.get(listenersKey) as Set<RuleListener> | undefined
}
/**
 * While a tool listens, test every condition and keep the most recent results on the host.
 * @param own - Host whose rules to observe.
 * @param receive - Receives rule notifications.
 */
export function listenToRules(own: SimulationHost, receive: RuleListener = () => {}) {
  const active = listening(own) ?? new Set<RuleListener>()
  own.parts.set(listenersKey, active)
  active.add(receive)
  return () => {
    active.delete(receive)
    if (!active.size && listening(own) === active) own.parts.delete(listenersKey)
  }
}
/**
 * Returns the rule evaluation traces held by a host.
 * @param own - Host collecting traces.
 */
export const ruleTraces = (own: SimulationHost): readonly RuleTrace[] => own.traces
/**
 * Returns the rules recorded as fired by a host.
 * @param own - Host collecting activations.
 */
export const firedRules = (own: SimulationHost): readonly FiredRule[] => own.rules
/**
 * Call in init to start a new history when reusing the same context.
 * @param own - Host whose rule history to clear.
 */
export function clearFiredRules(own: SimulationHost): void {
  own.rules.length = 0
  own.traces.length = 0
}

type ParametersByName = Record<string, unknown>
export type { RuleOptions, RuleEvent }
type Hook<Subject, Result> = (event: RuleEvent<Subject>, params: ParametersByName) => Result

function registered<Value>(table: Map<string, Value>, kind: string, name: string): Value {
  const value = table.get(name)
  if (value === undefined) throw new Error(`Register the ${kind} "${name}" first.`)
  return value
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
  qualities: ReadonlyMap<string, WorldStateFile['qualities'][number]>,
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
        rule: event,
        own: {},
        ...(player !== undefined && { player }),
        ...((typeof subject === 'string' || typeof subject === 'number') && { subject: subject as Actor }),
      }
      const params = definition.params.parse(action.params ?? {})
      if (finish) return definition.finish?.(simulation, params, call)
      if (definition.run(simulation, params, call) === 'running')
        throw Error('Action "' + name + '" cannot keep running in a rule.')
      return
    }
    case 'setQuality':
    case 'addQuality': {
      const before = qualityOf(memory, name)
      const value = action.type === 'setQuality' ? action.value : (typeof before === 'number' ? before : 0) + action.by
      const quality = qualities.get(name)
      return setQuality(
        memory,
        name,
        quality?.type === 'number' && typeof value === 'number'
          ? clamp(value, quality.least ?? -Infinity, quality.most ?? Infinity)
          : value,
      )
    }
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

/**
 * The registry holds definitions only. Each game state supplies its own facts and repeat history.
 * @param world - Optional world definitions for the rules.
 */
export function createRuleManager<Subject = undefined>(world?: WorldStateFile) {
  const qualities = new Map(world?.qualities.map((row) => [row.id, row]))
  function evaluator(event: RuleEvent<Subject>, complete = true) {
    return evaluate(
      event,
      qualities,
      (name, context, params) => registered(conditions, 'condition', name)(context, params),
      complete,
    )
  }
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
      for (const action of [...rule.then, ...(rule.else ?? [])])
        if (action.type === 'custom') actions.get(action.name)?.params?.parse(action.params ?? {})
      batch.add(rule.id)
    }
    // Stable sorts keep equal actions in array order and equal rules in registration order.
    for (const rule of rules) {
      ids.add(rule.id)
      rule.else?.sort((first, second) => (first.order ?? 0) - (second.order ?? 0))
      rule.then.sort((first, second) => (first.order ?? 0) - (second.order ?? 0))
      registered(triggers, 'trigger', rule.trigger).push(rule)
    }
    for (const trigger of new Set(rules.map((rule) => rule.trigger)))
      registered(triggers, 'trigger', trigger).sort(
        (first, second) => second.when.length - first.when.length || (second.priority ?? 0) - (first.priority ?? 0),
      )
  }

  const manager = {
    createMemory(): RuleMemory {
      const memory = createRuleMemory()
      for (const row of qualities.values()) setQuality(memory, row.id, row.start)
      return memory
    },
    registerGameAction(definition: GameAction, options?: { player?: true }) {
      const { name, params } = definition
      actions.set(name, {
        definition,
        params,
        player: options?.player === true,
        presentation: false,
        run(event, values) {
          run({ type: 'custom', name, params: values }, event, actions, qualities)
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
    trace(memory: RuleMemory, test: WrittenCondition, options: RuleOptions<Subject>) {
      return evaluator({ ...options, trigger: '', memory })(test)
    },
    test(memory: RuleMemory, tests: readonly WrittenCondition[], options: RuleOptions<Subject>): boolean {
      const event = { ...options, trigger: '', memory }
      const trace = evaluator(event, false)
      return tests.every((condition) => trace(condition).passed)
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
        run(action, event, actions, qualities, options.finish)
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
      type PendingTrace = RuleTrace & { ran: RuleTrace['ran'] }
      type Branch = { rule: Rule; passed: boolean; trace: PendingTrace | undefined; list: RuleAction[] }
      const selected: Branch[] = []
      let fallback: Branch | undefined
      const host = hostOf(simulation.state)
      const tools = listening(host)
      const notifications: RuleTrace[] | undefined = tools && []
      const trace = evaluator(event, !!tools)
      for (const rule of rulesOf(trigger)) {
        if (!ready(rule, memory, tick) || !matchesFilter(event, rule.filter)) continue
        const tested = tools && rule.when.map(trace)
        const passed = tested ? tested.every((one) => one.passed) : rule.when.every((one) => trace(one).passed)
        let result: PendingTrace | undefined
        if (tested && tools) {
          result = { tick, rule: rule.id, trigger, passed, conditions: tested, ran: 'nothing' }
          host.traces.unshift(result)
          if (host.traces.length > 20) host.traces.pop()
          notifications?.push(result)
        }
        const list = passed ? rule.then : rule.else
        if (!list?.length) continue
        const branch = { rule, passed, trace: result, list }
        if (options.mode === 'all') selected.push(branch)
        else if (passed) {
          selected.push(branch)
          break
        } else fallback ??= branch
      }
      if (!selected.length && fallback) selected.push(fallback)
      for (const { list } of selected)
        for (const action of list)
          if (action.type === 'custom' && !simulation.plan.actions.has(action.name))
            registered(actions, 'action', action.name)
      const fired: string[] = []
      for (const { rule, passed, trace: result, list } of selected) {
        if (!ready(rule, memory, tick)) continue
        if (result) result.ran = passed ? 'then' : 'else'
        if (passed) {
          if (rule.repeat !== 'always' || !list.every((action) => presentationOnly(action, actions)))
            writeFact(memory.fired, rule.id, tick)
          fired.push(rule.id)
          host.rules.unshift({ tick, ruleId: rule.id, trigger })
          if (host.rules.length > 20) host.rules.pop()
        }
        for (const action of list) run(action, event, actions, qualities)
      }
      if (notifications && tools) for (const result of notifications) for (const receive of tools) receive(result)
      return fired
    },
  }
  manager.registerGameAction(soundAction)
  return manager
}

/** Evaluates conditions and dispatches registered actions. */
export type RuleManager<Subject = undefined> = ReturnType<typeof createRuleManager<Subject>>
