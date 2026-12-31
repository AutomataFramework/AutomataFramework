import { field, sceneFields } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../../materials/colour.ts'

const layer = field(id, { label: 'Sorting layer' })
export const sortingLayers = z.array(layer).optional()
export const spriteComponent = sceneFields.sprite.extend({
  billboard: field(z.enum(['free', 'y', 'camera']).optional(), { label: 'Facing' }),
  sortingLayer: layer.optional(),
})
