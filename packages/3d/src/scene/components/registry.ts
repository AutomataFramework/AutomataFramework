import type { ZodType } from 'zod'
import { gameplay3D } from '@automataframework/core'
import { materialComponent } from '../../materials/material.ts'
import { lightSchema } from '../../materials/light.ts'
import { fracture } from '../placed/fracture.ts'
import { navigationObstacle } from '../sectors/sectors.ts'
import { spriteComponent } from './sprite.ts'

export function builtInComponents(custom?: Record<string, ZodType>) {
  return {
    fracture3D: fracture,
    navigationObstacle3D: navigationObstacle,
    ...gameplay3D,
    sprite3D: spriteComponent,
    material3D: materialComponent,
    ...custom,
    light3D: lightSchema,
  }
}
