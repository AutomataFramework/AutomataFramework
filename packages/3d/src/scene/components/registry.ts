import type { ZodType } from 'zod'
import { gameplay3D } from '@automataframework/core'
import { materialComponent } from '../../materials/material.ts'
import { lightSchema } from '../../materials/light.ts'
import { atmosphereVolume } from '../volumes/atmosphere.ts'
import { lightVolume } from '../volumes/light.ts'
import { fogVolume } from '../volumes/fog.ts'
import { lightPortal } from '../placed/portal.ts'
import { fracture, mirror, reflectionProbe } from '../placed/index.ts'
import { navigationObstacle } from '../sectors/sectors.ts'
import { spriteComponent } from './sprite.ts'
export function builtInComponents(custom?: Record<string, ZodType>) {
  return {
    atmosphereVolume3D: atmosphereVolume,
    fogVolume3D: fogVolume,
    lightVolume3D: lightVolume,
    lightPortal3D: lightPortal,
    mirror3D: mirror,
    reflectionProbe3D: reflectionProbe,
    fracture3D: fracture,
    navigationObstacle3D: navigationObstacle,
    ...gameplay3D,
    sprite3D: spriteComponent,
    material3D: materialComponent,
    ...custom,
    light3D: lightSchema,
  }
}
