import { action, field, pauseScene, type Simulation } from '@automataframework/core'
import { z } from 'zod'
import { cameraRig3D, cameraState3D, releaseCamera3D, useCamera3D } from './rig.ts'

function open(simulation: Simulation, { priority = 0 }: { priority?: number | undefined }) {
  const { state } = simulation.shared(cameraState3D)
  if (state.photo) return
  const request = useCamera3D(simulation, { mode: 'photo', priority })
  const paused = (simulation.state.scenes ?? [])
    .filter((scene) => !scene.paused)
    .map(({ id, since }) => ({ id, since }))
  state.photo = { request, paused }
  for (const { id } of paused) pauseScene(simulation, id, true)
}

function close(simulation: Simulation) {
  const { state } = simulation.shared(cameraState3D)
  if (!state.photo) return
  releaseCamera3D(simulation, state.photo.request)
  for (const { id, since } of state.photo.paused)
    if (simulation.state.scenes?.some((scene) => scene.id === id && scene.since === since))
      pauseScene(simulation, id, false)
  delete state.photo
  if (state.current?.mode === 'photo') cameraRig3D(simulation, state.current.id)
}

// A paused scene cannot resolve its own rig when a sequence takes or returns the camera.
export function resolvePhotoRig(simulation: Simulation) {
  const { state } = simulation.shared(cameraState3D)
  if (state.current && state.photo) cameraRig3D(simulation, state.current.id)
}

export const photoActions = Object.freeze([
  action({
    name: 'photo.open',
    label: 'Open photo mode',
    params: z.strictObject({
      priority: field(z.number().optional(), { label: 'Priority', unitless: 'Higher requests win' }),
    }),
    run(simulation, params) {
      open(simulation, params)
      return 'done'
    },
    finish: open,
  }),
  action({
    name: 'photo.close',
    label: 'Close photo mode',
    params: z.strictObject({}),
    run(simulation) {
      close(simulation)
      return 'done'
    },
    finish: close,
  }),
])
