import type { Context } from './features/context/context.ts'
import { skillsSchema } from './features/skills/skills.ts'
import { shopSchema, recipesSchema } from './features/trade/schema.ts'
import { statsSchema } from './features/stats/stats.ts'
import { mapSchema } from './features/maps/schema.ts'
import { itemsSchema } from './features/items/items.ts'
import { type Content, type LoadOptions, type Read, loadGame as loadWith } from './features/content/load.ts'
import { episodesSchema } from './features/episodes/episodes.ts'
import { controlsSchema } from './features/input/controls.ts'
import { pathsSchema } from './features/paths-schema/schema.ts'
import { brainSchema } from './features/brains/schema.ts'
import { placesSchema, placeProblems } from './features/levels/schema.ts'
import { goalsSchema } from './features/goals/schema.ts'
import { rulesSchema } from './features/rules/schema.ts'
import type { Result } from './lib/result.ts'

export { statsSchema, mapSchema }
export { statCount, earned, earn, registerStatActions, statsProblems } from './features/stats/stats.ts'
export type { StatsFile } from './features/stats/stats.ts'
export type { MapFile, MapReferences } from './features/maps/schema.ts'
export { mapsProblems } from './features/maps/schema.ts'
export type { MapPin } from './features/maps/maps.ts'
export {
  placeFound,
  findPlace,
  updateMap,
  mapPins,
  pinMap,
  unpinMap,
  canTravel,
  registerMapActions,
} from './features/maps/maps.ts'
export { skillsSchema, shopSchema, recipesSchema }
export { skillsProblems, skillStatus, unlockSkill, registerSkillActions } from './features/skills/skills.ts'
export type { SkillsFile, SkillStatus } from './features/skills/skills.ts'
export { tradeProblems } from './features/trade/schema.ts'
export type { ShopFile, RecipesFile } from './features/trade/schema.ts'
export { buy, sell, craft, stockLeft, registerShopActions, registerRecipeActions } from './features/trade/trade.ts'
export type { Bought, Sold, Crafted } from './features/trade/trade.ts'
export {
  itemOf,
  giveItem,
  takeItem,
  itemsSchema,
  itemsProblems,
  heldItems,
  useItem,
  equippedIn,
  equip,
  unequip,
  equipChange,
  registerItemActions,
} from './features/items/items.ts'
export type { Item, ItemsFile } from './features/items/items.ts'
export { commandRunner } from './features/commands/commands.ts'
export { runCommandsNow, withRunCommands } from './features/game/tick.ts'
export type { Command, Game, Inputs, Player, PlayerInput, Start, State } from './features/game/game.ts'
export {
  checkpoint,
  heldTicks,
  isDown,
  lose,
  newState,
  runReload,
  slowMotion,
  stick,
  takeCheckpoint,
  takePress,
  takeSlowMotion,
  wasPressed,
  win,
} from './features/game/game.ts'
export { playersJoined, playersLeft } from './features/game/players.ts'
export { chance, random, randomInteger, randomPick } from './features/game/random.ts'
export { drawFrame, step } from './features/game/tick.ts'
export { orderProblemDetails, orderProblems, over, playing, set, timed, timeSystems } from './features/game/systems.ts'
export { recordChanges } from './features/game/changes.ts'
export type { Change } from './features/game/changes.ts'
export type {
  Condition,
  Group,
  OrderProblem,
  System,
  SystemSet,
  SystemTimes,
  Systems,
} from './features/game/systems.ts'
export type { GameStore } from './features/game/store.ts'
export { restoreState, serialize } from './features/game/serialize.ts'
export type { Serialized } from './features/game/serialize.ts'
export { context, createContext, partOf, provide, release, reset } from './features/context/context.ts'
export type { Context } from './features/context/context.ts'
export { position2D, relation, trait } from './features/world/traits.ts'
export { entitiesOf, entityCounts, restore, snapshot } from './features/world/snapshot.ts'
export type { Entities } from './features/world/snapshot.ts'
// The ECS types a game's code names, so it needs no import of its own from Koota.
export type { Entity, Trait, World } from 'koota'
export { rulesSchema, placesSchema, goalsSchema, pathsSchema, brainSchema }
export type { Health, Respawn, Life, LifeSettings } from './features/life/life.ts'
export {
  health,
  lifeSettings,
  createLife,
  hurt,
  heal,
  kill,
  updateLife,
  isDead,
  keepDeaths,
  registerLifeActions,
} from './features/life/life.ts'
export type { PlacesFile, SignThing } from './features/levels/schema.ts'
export type { Levels, LevelChange, LevelSettings, Signs } from './features/levels/levels.ts'
export {
  createLevels,
  requestLevel,
  updateLevels,
  levelBusy,
  levelSettings,
  useDoor,
  reachCheckpoint,
  door,
  savePoint,
  sign,
  createSigns,
  updateSigns,
  addPlaces,
  registerLevelActions,
  canAutosave,
} from './features/levels/levels.ts'
export type { Goal, GoalsFile } from './features/goals/schema.ts'
export type { GoalStatus } from './features/goals/goals.ts'
export { goalStatus, openGoals, completeGoal, finalDone, registerGoalActions } from './features/goals/goals.ts'
export type { BrainFile, BrainNode } from './features/brains/schema.ts'
export type { BrainState, Brains, BrainAction, BrainStatus } from './features/brains/tree.ts'
export { registerWalkAction } from './features/brains/walk.ts'
export type { BrainRunner } from './features/brains/brains.ts'
export { mind, createBrainRunner, hourOf, withinSteps } from './features/brains/brains.ts'
export {
  actionCatalog,
  frameworkActionParams,
  reservedActionPrefixes,
  nearestFrameworkAction,
} from './features/rule-parameters/parameters.ts'
export { distance as editDistance } from './features/content/say.ts'
export { parseJson } from './features/content/locate.ts'
export type { Rule, RuleAction, RuleCondition, RulesFile } from './features/rules/schema.ts'
export { clearFiredRules, createRuleManager, firedRules } from './features/rules/manager.ts'
export type { FiredRule, RuleEvent, RuleManager, RuleOptions } from './features/rules/manager.ts'
export type { RuleMemory } from './features/rules/memory.ts'
export {
  addItem,
  addQuality,
  createRuleMemory,
  flagOf,
  itemCountOf,
  qualityOf,
  removeItem,
  setFlag,
  setQuality,
} from './features/rules/memory.ts'
export type { Kind, Kinds } from './features/content/kinds.ts'
export {
  checkFile,
  content,
  episodeLoaded,
  loadEpisode,
  replaceContent,
  takeReloaded,
} from './features/content/load.ts'
export type { Content, Entry, LoadOptions, Read } from './features/content/load.ts'

/** Core's own kinds of content file (a plain list, kept here, above the features they belong to). */
export const coreKinds = {
  stats: statsSchema,
  map: mapSchema,
  items: itemsSchema,
  skills: skillsSchema,
  shop: shopSchema,
  recipes: recipesSchema,
  controls: controlsSchema,
  episodes: episodesSchema,
  rules: rulesSchema,
  places: placesSchema,
  goals: goalsSchema,
  paths: pathsSchema,
  brain: brainSchema,
}

/**
 * Reads a game's files, checking core's own kinds, the caller's (`kinds`, such as the shell's) and the game's own
 * (listed in `automata.json`).
 */
export const loadGame = (read: Read, into?: Context, options: LoadOptions = {}): Promise<Result<Content>> =>
  loadWith(read, into, { ...options, kinds: { ...coreKinds, ...options.kinds, places: placesSchema } }, [placeProblems])
export type { Manifest, LoadedManifest } from './features/manifest/manifest.ts'
export type { Extension, LinkCheck, Path, ListedFile, PlacedProblem } from './features/extensions/extensions.ts'
export { kindsOf, extensionProblems } from './features/extensions/extensions.ts'
export { addUpgrade, upgrade } from './features/upgrade/upgrade.ts'
export type { Seat } from './features/input/seats.ts'
export { createFeed } from './features/input/feed.ts'
export {
  controlsSchema,
  defaultBindings,
  layoutBindings,
  mouseButtons,
  mouseSticks,
} from './features/input/controls.ts'
export { stickDirections } from './features/input/directions.ts'
export type { Action, Bindings, Controls, Layout } from './features/input/controls.ts'
export { createSaves, slots } from './features/saves/saves.ts'
export type { KeyValue } from './features/saves/saves.ts'
export { addVersionStep } from './features/saves/version.ts'
export type { SavedWorld } from './features/saves/version.ts'
export { editionOf, episodesSchema, isOpen, nextAfter } from './features/episodes/episodes.ts'
export type { Edition, Episode, Episodes } from './features/episodes/episodes.ts'
export { hashState } from './features/plays/hash.ts'
export { recordPlay, replayPlay } from './features/plays/plays.ts'
export type { Play } from './features/plays/plays.ts'
export { recordRound, seekRound } from './features/plays/round.ts'
export type { Round } from './features/plays/round.ts'
export { playBackground, playMusic, playSound, stopBackground, stopMusic, takeSounds } from './features/audio/queue.ts'
export type { Reachable, Target } from './features/reach/reach.ts'
export { pickTarget, pullPickup2D } from './features/reach/reach.ts'
export type { Feedback } from './features/haptics/feedback.ts'
export {
  feedback,
  shake,
  hitFlash,
  hitMark,
  rumble,
  fade,
  signpost,
  death,
  takeFeedback,
} from './features/haptics/feedback.ts'
export { buzz, takeBuzzes } from './features/haptics/buzz.ts'
export type { Popup } from './features/popups/popups.ts'
export { notice, popup, takePopupDetails, takePopups } from './features/popups/popups.ts'
export {
  hint,
  hudEvent,
  hudWhile,
  inReach,
  marker,
  takeMarkers,
  nextHoldTicks,
  nextLit,
  takeHints,
} from './features/hints/hints.ts'
export type { Hint, Marker } from './features/hints/hints.ts'
export { clamp, inverseLerp, lerp } from './features/maths/numbers.ts'
export { ease, eases, tween } from './features/maths/eases.ts'
export type { EaseName } from './features/maths/eases.ts'
export {
  add2D,
  clampLength2D,
  distance2D,
  distanceSquared2D,
  length2D,
  lerp2D,
  moveToward2D,
  nearestIndex2D,
  normalize2D,
  scale2D,
  subtract2D,
} from './features/maths/vector-2d.ts'
export type { Vector2D } from './features/maths/vector-2d.ts'
export {
  secondsFromTicks,
  ticksFromSeconds,
  ticksPerSecond,
  timerAfter,
  timerDone,
  timerLeft,
  timerShare,
} from './features/timers/timers.ts'
export { stateMachine } from './features/state-machine/state-machine.ts'
export type { StateDefinition, StateMachine } from './features/state-machine/state-machine.ts'
export { listenFrom2D, takeListener2D, placeSound2D } from './features/audio/position.ts'
export type { Listener2D, Heard } from './features/audio/position.ts'
export type { Ask, SoundOptions, TrackOptions } from './features/audio/queue.ts'
export { cue } from './features/cues/cues.ts'
export type { Cue, CueSide } from './features/cues/cues.ts'
export type { Problem, Result } from './lib/result.ts'
export { findRoute } from './features/paths/search.ts'
export type { Neighbours, Route } from './features/paths/search.ts'
export { centreOf2D, gridEstimate, gridNeighbours, placeAt2D } from './features/paths/grid.ts'
export type { Grid } from './features/paths/grid.ts'
export { graphNeighbours } from './features/paths/graph.ts'
export type { Graph } from './features/paths/graph.ts'
export type { PathsFile } from './features/paths-schema/schema.ts'
export { createBlockers, setBlocker, registerPathActions, createPathMap } from './features/paths/map.ts'
export type { Blockers, PathMap } from './features/paths/map.ts'
export { createWalk, requestRoute, followRoute2D } from './features/paths/walk.ts'
export type { Walk } from './features/paths/walk.ts'
export { createRollbackSession } from './features/rollback/session.ts'
export type { RollbackOptions } from './features/rollback/session.ts'
export type { RollbackInput, RollbackMessage } from './features/rollback/ring.ts'
export type { RollbackEffects } from './features/rollback/effects.ts'
export type { Memento } from './features/plays/memento.ts'
export {
  driftTicks,
  hashEveryTicks,
  inputDelayTicks,
  mementoCount,
  mostCatchUpTicks,
  mostPlayTicks,
  mostRollbackTicks,
  skipEveryTicks,
} from './features/rollback/numbers.ts'
