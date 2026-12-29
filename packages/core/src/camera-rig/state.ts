import { sharedObject } from '../engine/keys.ts'
import type { Json, SharedKey, Simulation, SimulationView } from '../engine/types.ts'
import * as shots from '../view/shots.ts'

/** Resolve the winning request and interpolate its pose. Remap handles to creation indices on save and back on load. */
export type CameraRigAdapter<Request, Pose> = shots.RigAdapter<Simulation, Request, Pose>
/** A simulation's shot stack, last pose and tick-driven resolver. */
export type CameraRig<Request, Pose, State = shots.RigState<Request, Pose>, Inputs extends unknown[] = []> = {
  state: State
  shots: shots.ShotStack<Request>
  resolve(simulation: Simulation, ...inputs: Inputs): Pose
  current(simulation: Simulation | SimulationView): Pose | undefined
}

/**
 * Register the returned key with engine.shared(). Each simulation owns its shots, cuts and saved blend.
 * With a stateful adapter, `rig` and `state` refer to the same saved state.
 * @example `const rig = simulation.shared(cameraKey); shotStack(rig.shots).take(request); rig.resolve(simulation)`
 * @param name - Unique key in the saved game.
 * @param adapter - Resolves poses and supplies transition defaults or a frame with rig-specific state.
 */
export function createCameraRigState<Request extends shots.ShotRequest, Pose>(
  name: string,
  adapter: CameraRigAdapter<Request, Pose>,
): SharedKey<CameraRig<Request, Pose>>
export function createCameraRigState<
  Request extends shots.ShotRequest,
  Pose,
  State extends shots.RigState<Request, Pose, Travel>,
  Travel extends shots.Blend,
  Inputs extends unknown[],
>(
  name: string,
  adapter: shots.StatefulAdapter<Simulation, Request, Pose, State, Travel, Inputs>,
): SharedKey<CameraRig<Request, Pose, State, Inputs> & { readonly rig: State }>
export function createCameraRigState<
  Request extends shots.ShotRequest,
  Pose,
  State extends shots.RigState<Request, Pose, Travel>,
  Travel extends shots.Blend,
  Inputs extends unknown[],
>(
  name: string,
  adapter: CameraRigAdapter<Request, Pose> | shots.StatefulAdapter<Simulation, Request, Pose, State, Travel, Inputs>,
) {
  if ('frame' in adapter) return rigKey(name, adapter)
  return rigKey(name, shots.adaptShots(adapter))
}

function rigKey<
  Request extends shots.ShotRequest,
  Pose,
  State extends shots.RigState<Request, Pose, Travel>,
  Travel extends shots.Blend,
  Inputs extends unknown[],
>(name: string, adapter: shots.StatefulAdapter<Simulation, Request, Pose, State, Travel, Inputs>) {
  const saves = new WeakMap<CameraRig<Request, Pose, State, Inputs>, () => Json | undefined>()
  function open(owner: Simulation, saved?: Json) {
    const { save, ...rig } = shots.createCameraRigState(
      owner.entities,
      adapter,
      saved,
      (simulation): State => simulation.shared(key).state,
    )
    const camera = {
      ...rig,
      get rig(): State {
        return this.state
      },
      current(simulation: Simulation | SimulationView): Pose | undefined {
        return simulation.shared(key).state.current as Pose | undefined
      },
    }
    saves.set(camera, save)
    return camera
  }
  const key: SharedKey<CameraRig<Request, Pose, State, Inputs> & { readonly rig: State }> = sharedObject(name, {
    create: (simulation) => open(simulation),
    load: (saved, simulation) => open(simulation, saved),
    save: (camera) => saves.get(camera)!(),
  })
  return key
}
