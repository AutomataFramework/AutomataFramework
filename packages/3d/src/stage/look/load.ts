import { loadMeadow, type Parts } from '../../foliage/grass/meadow.ts'
import type { LightField } from '../../light/field.ts'
import type { Manifest, RenderType } from '@automataframework/core'
import {
  definitionOf,
  type LookDefinition,
  type LookState,
  type ViewControls,
} from '../../look-definition/definition.ts'
import { uniqueLookStates } from '../../look-definition/state.ts'
import type { BuiltScene } from '../../draw/list.ts'

export async function loadLooks(
  states: Map<LookDefinition, LookState>,
  available: readonly LookDefinition[],
  owner: RenderType<'owner'>,
  view: ViewControls,
  light: LightField | undefined,
  scene: BuiltScene | null,
  read: (path: string) => Promise<Blob>,
  manifest?: Manifest,
  parts?: Parts,
  sceneId?: string,
) {
  await Promise.all(
    available.map(async (look) => {
      const state = await definitionOf(look)?.load(owner, view, scene)
      if (state) states.set(look, state)
    }),
  )
  if (manifest && parts) await loadMeadow(states.values(), manifest, read, parts, sceneId)
  await Promise.all(
    [...uniqueLookStates(states.values())].map(async (state) => {
      if (light) await state.environment?.(light)
      await state.prepare?.(scene, read, manifest)
    }),
  )
}
