import { clamp } from '@automataframework/core'
import type { PhotoCamera3D } from './camera.ts'

export function makePhotoSetter3D(validate: (filter: string) => unknown) {
  return (camera: PhotoCamera3D, patch: Partial<PhotoCamera3D['settings']>) => {
    const { roll, fieldOfView, focusDistance, focusStrength, exposure, filter } = { ...camera.settings, ...patch }
    validate(filter)
    camera.settings = {
      roll: clamp(roll, -90, 90),
      fieldOfView: clamp(fieldOfView, 20, 100),
      focusDistance: clamp(focusDistance, 0.5, 50),
      focusStrength: clamp(focusStrength),
      exposure: clamp(exposure, -2, 2),
      filter,
    }
    return { ...camera.settings }
  }
}
