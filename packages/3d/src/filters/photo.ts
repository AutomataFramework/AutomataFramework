import { colourMatrixFilter, filterSteps } from '@automataframework/core/render'
import { clamp } from '@automataframework/core'
import type { PhotoSettings } from '../cameras/photo/photo.ts'
import none from '../../presets/filters/photo-none.json' with { type: 'json' }
import mono from '../../presets/filters/photo-mono.json' with { type: 'json' }
import sepia from '../../presets/filters/photo-sepia.json' with { type: 'json' }
import warm from '../../presets/filters/photo-warm.json' with { type: 'json' }
import cool from '../../presets/filters/photo-cool.json' with { type: 'json' }
import vivid from '../../presets/filters/photo-vivid.json' with { type: 'json' }

const presets = { none, mono, sepia, warm, cool, vivid }

export function photoFilter() {
  const entry = { id: 'photo', name: 'colourMatrix', settings: none, on: true }
  const step = filterSteps([colourMatrixFilter], [entry])[0]!
  let active = false
  return {
    step,
    active: () => active,
    select(camera?: PhotoSettings) {
      active = false
      if (!camera || (camera.filter === 'none' && camera.exposure === 0)) return
      const { filter, exposure } = camera
      if (!Number.isFinite(exposure)) throw Error('Photo exposure must be finite.')
      if (!Object.hasOwn(presets, filter)) throw Error('Choose a filter from the photo filter list.')
      const { rows } = presets[filter as keyof typeof presets]
      Object.assign(step.settings!, { rows, exposure: clamp(exposure, -2, 2) })
      active = true
    },
  }
}
