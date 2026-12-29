export * from './game-actions/scene.ts'
export type { GameAction, ActionCall } from './engine/types.ts'
export * from './game-actions/actions.ts'
export * from './game-actions/near.ts'
export * as sceneFields from './scene-fields/index.ts'
import { sharedObject } from './engine/keys.ts'
import type { Json, SharedKey, Simulation, SimulationView } from './engine/types.ts'
import { gameTick } from './numbers/timers.ts'
import {
  openShots,
  resolveShot,
  simpleFrame,
  shotStack,
  type RigState,
  type RigFrame,
  type Blend,
  type ShotRequest,
  type ShotStack,
  type Remap,
} from './view/shots.ts'
export { directShots, shotStack, type HandBack, type ShotStack } from './view/shots.ts'

/** Resolve the winning request and interpolate its pose. Remap handles to creation indices on save and back on load. */
export type CameraRigAdapter<Request, Pose> = {
  /** The prior pose is available only on an unchanged shot outside a blend. */
  destination(simulation: Simulation, request: Request | undefined, previous: Pose | undefined): Pose
  between(from: Pose, to: Pose, share: number): Pose
  blend(request: Request | undefined): { ticks: number; straight: boolean }
  remap?: Remap<Request>
}
/** A simulation's shot stack, last pose and tick-driven resolver. */
export type CameraRig<Request, Pose, State = RigState<Request, Pose>, Inputs extends unknown[] = []> = {
  state: State
  shots: ShotStack<Request>
  resolve(simulation: Simulation, ...inputs: Inputs): Pose
  current(simulation: Simulation | SimulationView): Pose | undefined
}

type StatefulAdapter<Request, Pose, State, Travel extends Blend, Inputs extends unknown[]> = {
  open(saved?: State): State
  remap?: Remap<Request>
  frame(
    simulation: Simulation,
    state: State,
    active: ShotStack<Request>['shots'][number] | undefined,
    ...inputs: Inputs
  ): RigFrame<Pose, Travel> | undefined
}

/**
 * Register the returned key with engine.shared(). Each simulation owns its shots, cuts and saved blend.
 * @example `const rig = simulation.shared(cameraKey); shotStack(rig.shots).take(request); rig.resolve(simulation)`
 * @param name - Unique key in the saved game.
 * @param adapter - Resolves poses and supplies transition defaults or a frame with rig-specific state.
 */
export function createCameraRigState<Request extends ShotRequest, Pose>(
  name: string,
  adapter: CameraRigAdapter<Request, Pose>,
): SharedKey<CameraRig<Request, Pose>>
export function createCameraRigState<
  Request extends ShotRequest,
  Pose,
  State extends RigState<Request, Pose, Travel>,
  Travel extends Blend,
  Inputs extends unknown[],
>(
  name: string,
  adapter: StatefulAdapter<Request, Pose, State, Travel, Inputs>,
): SharedKey<CameraRig<Request, Pose, State, Inputs>>
export function createCameraRigState<
  Request extends ShotRequest,
  Pose,
  State extends RigState<Request, Pose, Travel>,
  Travel extends Blend,
  Inputs extends unknown[],
>(name: string, adapter: CameraRigAdapter<Request, Pose> | StatefulAdapter<Request, Pose, State, Travel, Inputs>) {
  if ('frame' in adapter) return rigKey(name, adapter)
  return rigKey<Request, Pose, RigState<Request, Pose>, Blend & { from: Pose }, []>(name, {
    open: (saved) => saved ?? { next: 0, shots: [] },
    ...(adapter.remap && { remap: adapter.remap }),
    frame: (simulation, rig, active) =>
      rig.tick === gameTick(simulation) ? undefined : simpleFrame(simulation, rig, adapter, active),
  })
}

function rigKey<
  Request extends ShotRequest,
  Pose,
  State extends RigState<Request, Pose, Travel>,
  Travel extends Blend,
  Inputs extends unknown[],
>(name: string, adapter: StatefulAdapter<Request, Pose, State, Travel, Inputs>) {
  function open(owner: Simulation, saved?: Json) {
    const opened = openShots<Request, State>(owner.entities, adapter.open, saved, adapter.remap)
    return {
      ...opened,
      shots: opened.state,
      resolve(simulation: Simulation, ...inputs: Inputs): Pose {
        const { state } = simulation.shared(key)
        const frame = adapter.frame(simulation, state, shotStack(state).active(), ...inputs)
        return frame ? resolveShot(state, gameTick(simulation), frame) : state.current!
      },
      current(simulation: Simulation | SimulationView): Pose | undefined {
        return simulation.shared(key).state.current as Pose | undefined
      },
    }
  }
  const key: SharedKey<ReturnType<typeof open>> = sharedObject(name, {
    create: (simulation) => open(simulation),
    load: (saved, simulation) => open(simulation, saved),
    save: ({ save }) => save(),
  })
  return key
}

export type { Shading, Billboard, QuadOptions } from './view/quad.ts'
export { stencilTest } from './pipelines/schema.ts'
export type { GlobalUniformType, StencilTest } from './pipelines/types.ts'
export {
  editorOverlay,
  editorPanes,
  editorLayer,
  type EditorView2D,
  type OverlayScene,
  type OverlayMark,
  type ViewPane,
  type PaneRenderer,
} from './editor/panes.ts'
export { gradeSchema } from './colour/settings.ts'
export { gradeData, type GradeOptions } from './colour/film.ts'
export type { GradeControl, GradeSettings } from './colour/grade.ts'
import type { SimulationHost } from './world/host.ts'
import { type Content, type LoadOptions, type Read, loadGame as loadWith } from './content/load-game-content.ts'
import { episodesSchema } from './rules/episodes.ts'
import { controlsKind } from './input/control-bindings-schema.ts'
import { worldStateKind } from './rule-content/world.ts'
import { rulesKind, rulesSchema } from './rule-content/schema.ts'
import { audioBusLayout } from './audio-content/layout.ts'
export { audioBusLayout, newAudioBusLayout, type AudioBusLayout } from './audio-content/layout.ts'
export {
  musicTempo,
  musicTransitions,
  checkTransitions,
  type MusicTempo,
  type MusicTransition,
} from './audio-content/tempo.ts'
export type { SoundSource } from './audio-content/sources.ts'
import { sound } from './audio-content/sound.ts'
export { sound, type SoundFile, type SoundVoice } from './audio-content/sound.ts'
export { jumpTiming, type JumpTimers, type JumpSettings } from './feel/jump.ts'
export { gameTick, type Pace } from './numbers/timers.ts'
import { feel } from './feel/table.ts'
export { feel, type FeelTable, type FeelEntry } from './feel/table.ts'
export { combineFeel, type FeltEvent, type FeelMoment } from './feel/moment.ts'
export { feelParticles, feelTarget, feelShake } from './feel/display.ts'
export { createFeel } from './feel/module.ts'
import { emitter } from './emitters/schema.ts'
export { emitter, type Emitter } from './emitters/schema.ts'
export { particlesAt2D, particlesAt3D, type EmitterTime, type ParticleLook } from './emitters/particles.ts'
import { palette } from './kinds/palette.ts'
import { pipelines } from './pipelines/schema.ts'
import { animation2D } from './clips/animation.ts'
export { animation2D, type AnimationFile2D, type AnimationLayer, type AnimationParameters } from './clips/animation.ts'
export { animation3D, type AnimationFile3D } from './clips/skeleton.ts'
export type { BlendSpace, SkeletonModifier, ModifierTarget } from './clips/skeleton.ts'
export { animationPlayback } from './world/traits.ts'
export { applyPropertyTracks, type PropertyTrack } from './clips/properties.ts'
export { playAnimation2D, playAnimation3D, setAnimation2D, setAnimation3D, stepAnimation } from './clips/machine.ts'
export * from './clips/markers.ts'
import { clip2D } from './clips/clip.ts'
export { clip2D, type Clip2D } from './clips/clip.ts'
export { playClip2D, clipPicture2D, clipPictures2D, stepClips2D } from './clips/play.ts'
import { shader } from './pipelines/shader-file.ts'
export { shader, shaderKind, type ShaderFile } from './pipelines/shader-file.ts'
export type { ShaderModule } from './pipelines/shader.ts'
export type { RenderType } from './pipelines/render-type.ts'
export { reservedFilterNames } from './view/filters.ts'
export type * from './view/filters.ts'
export type { PipelineManifest } from './pipelines/types.ts'
import { manifestKind } from './kinds/manifest.ts'
import { messagesKind } from './words/messages.ts'
import { messageNotes } from './words/message-notes.ts'
import type { Result } from './lib/result.ts'

export { commandRunner } from './replay/commands.ts'
export { runCommandsNow, withRunCommands } from './runtime/tick.ts'
export type { Command, Game, Playable, Inputs, Player, PlayerInput, Start, State } from './runtime/game.ts'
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
} from './runtime/game.ts'
export { playersJoined, playersLeft } from './runtime/players.ts'
export { chance, random, randomInteger, randomPick, seededRandom } from './numbers/random.ts'
export { drawFrame, step } from './runtime/tick.ts'
export { ordered, orderProblems, over, playing, set, timed, timeSystems } from './schedule/system-groups.ts'
export { recordChanges } from './runtime/tick.ts'
export type { Change } from './schedule/changes.ts'
export type { Group, OrderProblem, System, SystemSet, SystemTimes } from './schedule/system-groups.ts'
export { restoreState, serialize } from './runtime/serialize.ts'
export type { Serialized } from './runtime/serialize.ts'
export { rendererHost } from './simulation/renderer.ts'
export { createSimulationHost, hostOf } from './world/host.ts'
export type { SimulationHost } from './world/host.ts'
export { position2D, relation, subjectName, inScene, trait } from './world/traits.ts'
export type { RequiredTraits } from './world/required-traits.ts'
export { findSubject, placeSubject } from './subjects/find.ts'
export { entitiesOf, entityCounts, restore, snapshot } from './snapshot/snapshot.ts'
export type { Entities } from './snapshot/snapshot.ts'
// The ECS types a game's code names, so it needs no import of its own from Koota.
export type { Entity, World } from 'koota'
export { rulesSchema }
export type { Ticking } from './numbers/timers.ts'
export {
  ruleAction,
  condition as ruleCondition,
  triggerFilter,
  checkFilter,
  conditionList,
  actionList,
  nameConditions,
  nameActions,
} from './rule-content/schema.ts'
export { matchesFilter } from './rules/filter.ts'
export { actionCatalog } from './rules/parameters.ts'
export { jsonKeyRow, parseJson } from './kinds/locate.ts'
export type {
  Condition,
  TriggerFilter,
  Rule,
  RuleAction,
  RuleCondition,
  RulesFile,
  WrittenCondition,
  WrittenRule,
} from './rule-content/schema.ts'
export { worldStateKind, worldStateSchema, type WorldStateFile } from './rule-content/world.ts'
export type { ConditionTrace, RuleTrace } from './world/host.ts'
export { listenToRules, ruleTraces, clearFiredRules, createRuleManager, firedRules } from './rules/manager.ts'
export type { FiredRule, RuleEvent, RuleManager, RuleOptions } from './rules/manager.ts'
export type { RuleMemory } from './rules/memory.ts'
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
} from './rules/memory.ts'
export { kind, type ContentKind, type Explanation } from './kinds/kind.ts'
export { schemaFromJson, type Kind, type Kinds } from './content-set/registry.ts'
export type { ContentSet, DeepReadonly } from './content-set/snapshot.ts'
export { resolvePalette } from './content-set/palette.ts'
export { contentValue, readContent } from './content-set/read.ts'
export {
  checkFile,
  content,
  contentSet,
  episodeLoaded,
  loadEpisode,
  replaceContent,
  takeReloaded,
} from './content/load-game-content.ts'
export type { Content, Entry, LoadOptions, Read } from './content/load-game-content.ts'

/** Core's own kinds of content file (a plain list, kept here, above the features they belong to). */
export const coreKinds = {
  manifest: manifestKind,
  palette,
  emitter,
  feel,
  sound,
  audioBusLayout,
  pipelines,
  shader,
  clip2D,
  animation2D,
  messages: messagesKind,
  messageNotes,
  controls: controlsKind,
  episodes: episodesSchema,
  rules: rulesKind,
  worldState: worldStateKind,
}

/**
 * Reads a game's files, checking core's own kinds, the caller's (`kinds`, such as the shell's) and the game's own
 * (listed in `automata.json`).
 * @param read - Reads project files by path.
 * @param into - Host receiving the loaded game.
 * @param options - Content and loading settings.
 */
export const loadGame = (read: Read, into?: SimulationHost, options: LoadOptions = {}): Promise<Result<Content>> =>
  loadWith(read, into, { ...options, kinds: { ...coreKinds, ...options.kinds } })
export type { Manifest, LoadedManifest, ManifestOverride } from './kinds/manifest.ts'
export { applyOverrides, builtInTags } from './kinds/manifest.ts'
export { stageCards2D, type CardFrame2D, type StageImage2D, type StageCard2D } from './shared/stage-cards.ts'
export { palette, type Palette } from './kinds/palette.ts'
export { messageNotes, type MessageNotes } from './words/message-notes.ts'
export { pluralCategories, pluralCategoryNames, type PluralCategory } from './words/plurals.ts'
export { inspectorFields, fieldActionsAt } from './edits/inspector.ts'
export { fieldActionOps } from './edits/action-ops.ts'
export { field, fieldUnits, fieldActionSchema, contentStep } from './fields/field.ts'
export type { FieldAction, FieldControl, FieldMeta, FieldUnit, ContentPath, ContentStep } from './fields/field.ts'
export { describeZodIssue } from './kinds/say.ts'
export {
  slugId,
  positiveNumber,
  unitShare,
  angleDegrees,
  envelope,
  recordId,
  fileUid,
  uniqueIds,
} from './fields/shapes.ts'
export { byType, changeEach, changeFields, withIds, type FieldChange } from './fields/steps.ts'
export { firstUid, newUid, type ResourceUID } from './fields/uid.ts'
export type { Reference, ProjectView } from './kinds/kind.ts'
export {
  referenceGraph,
  viewOf as projectView,
  type ReferenceNode,
  type ReferenceEdge,
  type CodeMention,
  type ReferenceGraph,
} from './references/graph.ts'
export { checkProject } from './project/check.ts'
export { createContentOps, deleteContentOps } from './project/content.ts'
export { renameOps, repairOps, uidIndex, type UidIndex } from './project/repair.ts'
export type { ContentProblem } from './kinds/problems.ts'
export type { Extension, LinkCheck, Path, ListedFile, PlacedProblem } from './kinds/extensions.ts'
export { addExtensionMessage, kindsOf, extensionProblems } from './kinds/extensions.ts'
export { upgrade } from './content/upgrade.ts'
export { upgradeFiles } from './content/upgrade-files.ts'
export { canonicalize, contentHash, writeContent } from './content/canonical.ts'
export { canonicalFiles } from './content/canonical-files.ts'
export type {
  Applied,
  AtomicOp,
  Committed,
  Conflict,
  ContentFiles,
  HeldBatch,
  Refused,
  Sha256,
  Transaction,
} from './edits/types.ts'
export { contentKey } from './edits/key.ts'
export { type FolderEntry, type FolderFiles, checkPath, memoryFolder } from './files/folder.ts'
export { applyOp, invertOp } from './edits/apply.ts'
export { diffFiles } from './edits/diff.ts'
export { heldBatchSchema, opsSchema } from './edits/schema.ts'
export { type ProjectKinds, kindOf, projectKinds } from './transactions/check.ts'
export { type Log, applyTransaction, commitTransaction, invertTransaction } from './transactions/apply.ts'
export { rebase, revertGroup } from './transactions/rebase.ts'
export type { Seat } from './input/seats.ts'
export { createFeed } from './input/feed.ts'
export {
  controlsSchema,
  defaultBindings,
  layoutBindings,
  mouseButtons,
  mouseSticks,
} from './input/control-bindings-schema.ts'
export { stickDirections } from './input/directions.ts'
export type { Action, Bindings, Controls, Layout, TouchLook } from './input/control-bindings-schema.ts'
export { createSaves, slots } from './saves/saves.ts'
export type { KeyValue } from './saves/saves.ts'
export type { SavedWorld } from './saves/version.ts'
export { editionOf, episodesSchema, isOpen, nextAfter } from './rules/episodes.ts'
export type { Edition, Episode, Episodes } from './rules/episodes.ts'
export { hashState } from './replay/hash.ts'
export { recordPlay, replayPlay } from './replay/plays.ts'
export type { Play } from './replay/plays.ts'
export { recordRound, seekRound } from './replay/round.ts'
export type { Round } from './replay/round.ts'
export { playBackground, playMusic, stopBackground, stopMusic } from './requests/queue.ts'
export type { Reachable, Target } from './requests/reach.ts'
export { pickTarget, pullPickup2D } from './requests/reach.ts'
export type { Feedback } from './requests/player-feedback.ts'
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
} from './requests/player-feedback.ts'
export { buzz, takeBuzzes } from './requests/buzz.ts'
export type { Popup } from './requests/popups.ts'
export { notice, popup, takePopupDetails, takePopups } from './requests/popups.ts'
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
} from './requests/hints.ts'
export type { Hint, Marker } from './requests/hints.ts'
export { clamp, curveComponent, inverseLerp, lerp, smoothStep } from './numbers/numbers.ts'
export { ease, eases, tween } from './numbers/eases.ts'
export { startTimeline, startTween, stopTween } from './tweens/tweens.ts'
export type { TimelineItem, TweenItem, TweenState, TweenTarget } from './numbers/tween-items.ts'
export { pauseScene, startScene, stopScene } from './scenes/scenes.ts'
export type { EaseName } from './numbers/eases.ts'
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
} from './numbers/vector-2d.ts'
export type { Vector2D } from './numbers/vector-2d.ts'
export { secondsFromTicks, ticksFromSeconds, ticksPerSecond } from './numbers/timers.ts'
export { timerAfter, timerDone, timerLeft, timerShare } from './runtime/timers.ts'
export { stateMachine } from './numbers/state-machine.ts'
export type { StateDefinition, StateMachine } from './numbers/state-machine.ts'
export {
  type Listener3D,
  listenFrom3D,
  takeListener3D,
  hasListener,
  placeSound3D,
} from './requests/sound-position-3d.ts'
export { faceFrom, takeFacing, type Facing } from './requests/facing.ts'
export { listenFrom2D, takeListener2D, placeSound2D } from './requests/position.ts'
export type { Listener2D, Heard } from './requests/position.ts'
export { playSound, takeSounds, type Ask, type SoundOptions } from './requests/position.ts'
export type { TrackOptions } from './requests/queue.ts'
export { cue } from './requests/cues.ts'
export type { Cue, CueSide } from './requests/cues.ts'
export type { Problem, Result } from './lib/result.ts'
export { createRollbackSession } from './rollback/session.ts'
export type { RollbackOptions } from './rollback/session.ts'
export type { RollbackInput, RollbackMessage } from './rollback/ring.ts'
export type { RollbackEffects } from './rollback/effects.ts'
export type { Memento } from './replay/memento.ts'
export {
  driftTicks,
  hashEveryTicks,
  inputDelayTicks,
  mementoCount,
  mostCatchUpTicks,
  mostPlayTicks,
  mostRollbackTicks,
  skipEveryTicks,
} from './rollback/numbers.ts'
export { closeName, closestNames, distance as editDistance } from './kinds/close-names.ts'
export { type FrameStats, createStats } from './view/stats.ts'
export {
  type Grows,
  type Rectangle,
  type Shown,
  type View,
  fitScale,
  insideView,
  viewOf,
} from './view/fit-rectangle.ts'
export {
  pagePoint2D,
  type Place,
  type Stage,
  type Projection,
  type FrameView,
  type QualityLevel,
  type PagePoint,
  type TouchSender,
  type LookPort,
  type CapturePort,
} from './view/stage.ts'
export type { OpenStage } from './runtime/game.ts'
export {
  type Vector3D,
  add3D,
  subtract3D,
  scale3D,
  dot,
  cross,
  length3D,
  distance3D,
  normalize3D,
} from './numbers/vector-3d.ts'
export { sine, cosine, arcCosine, angleOf } from './numbers/angles.ts'
export type {
  WorldHit2D,
  WorldAsk2D,
  WorldQuery2D,
  WorldHit3D,
  WorldAsk3D,
  WorldQuery3D,
} from './numbers/world-query.ts'
export { springToward, type Spring } from './numbers/spring.ts'
export { setMotion, motionLevel } from './requests/motion.ts'
export { type Quaternion, multiplyQuaternions } from './numbers/quaternion-3d.ts'
export { srgbToLinear, brightness, oklab } from './colour/colour.ts'

export { defineGame, type GameDefinition, type SharedThings, type ObjectsOf } from './engine/definition.ts'
export { gameFromPlan } from './runtime/game.ts'
export { isSavedStore } from './shared/stores.ts'
export { presentationFlag, presentationFlagOn } from './requests/presentation.ts'
export { createEngine, engineFor, group, orderProblemDetails, planFor } from './runtime/definition.ts'
export type { AtomStore, NestedData, NestedStore, ReadableStore, RecordStore, Viewed } from './engine/stores/types.ts'
export { sharedAtom, sharedComputed, sharedDeepMap, sharedMap, type StoreValues } from './shared/stores.ts'
export { shared, sharedObject, sharedCache, effect, rendererShared, event, observe, Events } from './engine/keys.ts'
export type {
  Engine,
  Module,
  PresentationFlag,
  LoadContext,
  BuiltEngine,
  EnginePlan,
  Simulation,
  SimulationView,
  Renderer,
  RendererKey,
  RendererOptions,
  SharedKey,
  SharedObject,
  EffectKey,
  EventKey,
  Observer,
  Impact,
  Subject,
  FoundSubject,
  PlayerSubject,
  SubjectFinder,
  SystemGroup,
  Systems,
  GroupOptions,
  SystemList,
  StartSystem,
  TickSystem,
  PrepareSystem,
  DrawSystem,
  VersionStep,
  PlainData,
  Json,
  InputFrame,
  SimulationState,
  SceneDefinition,
  SceneState,
} from './engine/types.ts'
export type { ScheduleName, TickPhase } from './schedule/compile.ts'
export type { Trait, NamedTrait, TraitDefinition, RelationDefinition } from './world/traits.ts'
export {
  gameStore,
  simulationOf,
  createSimulation,
  restartSimulation,
  stopSimulation,
  swapContent,
  takeEffects,
} from './simulation/run.ts'
export { openRenderer, swapPaused } from './simulation/renderer.ts'

export {
  createAssetServer,
  verifyAsset,
  type AssetState,
  type Handle,
  type AssetProgress,
  type Loader,
  type LoaderContext,
  type AssetServer,
  type LoadedGroup,
} from './assets/server.ts'
export { loadAssetBundle } from './assets/bundle.ts'
export { requestLoad, createLoadBoundary, type PrepareLoad } from './requests/load.ts'
export {
  joinBytes,
  crc32,
  adler32,
  paeth,
  type PngChunk,
  readPngChunks,
  writePngChunks,
  unfilterPng,
} from './byte-formats/png.ts'
export { assetDigest } from './assets/digest.ts'
export type {
  SyncPort,
  SyncSnapshot,
  SubmitResult,
  SyncEvent,
  SyncMark,
  ReconcileRequest,
  ReconcileResult,
} from './sync/types.ts'
export { type SyncStorage, syncSession, memorySync, submitWithBlobs } from './sync/port.ts'
export { syncHash, assetHashes, reconcile } from './sync/reconcile.ts'
export { syncPortSuite } from './sync/suite.ts'

export type { ExportTargetId, HostPort, HostAbilities, HostStorage, HostStore, DeliverResult } from './platform/host.ts'
export { memoryHost } from './platform/memory.ts'
export { hostSuite } from './platform/suite.ts'
export { contentIds } from './simulation/run.ts'
export {
  gameplay2D,
  gameplay3D,
  navigation3D,
  type Effector2D,
  type Effector3D,
  type EffectorShape2D,
  type EffectorShape3D,
  type Interact,
  type Interact2D,
  type Interact3D,
} from './gameplay/schema.ts'
export {
  addEffectorEffect2D,
  addEffectorEffect3D,
  effectorEntered,
  effectorLeft,
  effectorForces,
  type EffectorEffect,
  type EffectorVisit,
} from './gameplay/effectors.ts'
export { sceneGameplay, interactionRules, interacted } from './interactions/interactions.ts'
export { setEffector2D, setEffector3D } from './gameplay/volumes.ts'
export type { MouthShape } from './audio-content/sound.ts'
export { developModule, timeTravel } from './develop/module.ts'
export { createTimeTravel, type TimeTravel, type TravelOptions, type WorldSnapshot } from './develop/travel.ts'
export { testStateKind, testStateSchema, type TestStateFile } from './develop/test-state.ts'
export * from './picking/picking.ts'
export * from './colour/images.ts'
export { drawGizmo, type GizmoStyle, type Gizmos } from './editor/gizmos.ts'
export type { MonitorChannel } from './engine/types.ts'
export { monitor, type MonitorValue, type PlanOrder } from './development-input/monitor.ts'
export { messagePort, memoryPorts, type RemotePort, type RemoteGuard, type RemoteSession } from './remote/port.ts'
export { connectRemote, type RemoteClient } from './remote/client.ts'
export { serveRemote } from './remote/server.ts'
export { inspectionClient } from './replay/inspection.ts'
export type { PlacedThing } from './picking/picking.ts'
export type { SoundPreviewRequest, SoundPreviewResult, HeardSound, ScreenProblem } from './preview-ports/types.ts'
export { assetSettingsKind, type AssetSettings, type PixelArtSettings } from './asset-settings/settings.ts'
export { modelBudgets } from './asset-settings/budgets.ts'
