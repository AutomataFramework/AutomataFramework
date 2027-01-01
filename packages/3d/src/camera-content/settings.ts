import { type ContentKind, type Vector3D, contentValue, describeZodIssue, kind } from '@automataframework/core'
import {
  settings,
  degreesPerRadian,
  fastestTurn,
  fullDipSpeed,
  type CameraSettings as BaseSettings,
} from '../camera-settings/schema.ts'
import { cameraFields, type CameraPresentation } from '../camera-physical/schema.ts'
/** Camera behaviour and optional per-view settings. */
export type CameraSettings = BaseSettings & CameraPresentation

/** Supplies the tracked body's pose and movement to a camera. */
export type CameraTarget = {
  body: string
  position3D: Vector3D
  facing3D: Vector3D
  velocity3D: Vector3D
  grounded: boolean
  landed: number
  eyeHeight?: number
  /** Highest centreline garment point above the feet, in metres. */
  collarHeight?: number
  /** Bind-pose head, hair and headwear radius about the eye-height centre, in metres. */
  headRadius?: number
  stridePhase?: number
  subject?: number
}

/** Format 1 wrote the orbit camera's turn speed in radians per second. */
function inDegrees(file: unknown) {
  const { orbit } = file as { orbit?: { turnSpeed?: unknown } | null }
  if (typeof orbit?.turnSpeed !== 'number') return file
  return { ...(file as object), orbit: { ...orbit, turnSpeed: orbit.turnSpeed * degreesPerRadian } }
}

function upgradeFraming(file: unknown) {
  const source = file as { shoulder?: Record<string, unknown>; look?: Record<string, unknown> }
  const upgraded = { softZone: { enabled: false }, ...source }
  const { look, shoulder } = source
  if (look && typeof look === 'object' && 'deadZone' in look && !('stickDeadZone' in look)) {
    const { deadZone, ...rest } = look
    upgraded.look = { stickDeadZone: deadZone, ...rest }
  }
  if (!shoulder || typeof shoulder !== 'object' || !('dipMost' in shoulder || 'dipFrom' in shoulder)) return upgraded
  const { dipMost: most, dipFrom: from, ...rest } = shoulder
  // Format 3 allowed thresholds above the new full-dip speed and reached full depth at twice the threshold.
  const full = typeof from === 'number' && from >= fullDipSpeed ? from * 2 : undefined
  return { ...upgraded, shoulder: { ...rest, dip: { most, from, full } } }
}

/** Validates versioned 3D camera settings. */
export const camerasKind: ContentKind<CameraSettings> = kind({
  name: 'cameras3D',
  format: 4,
  path: 'config/{id}.json',
  schema: settings.extend(cameraFields),
  moreReferences: ({ rail }) => (rail?.id ? [{ kind: 'path3D', id: rail.id, path: ['rail', 'id'] }] : []),
  upgrades: { 1: inDegrees, 2: (file) => file, 3: upgradeFraming },
  explain(issue, file) {
    const path = [...issue.path, ...(issue.code === 'unrecognized_keys' ? issue.keys.slice(0, 1) : [])]
    const format = Number((file as { format?: unknown })?.format ?? 1)
    if (format < 4) {
      if (path[0] === 'look' && path[1] === 'stickDeadZone') path[1] = 'deadZone'
      if (path[0] === 'shoulder' && path[1] === 'dip') {
        const names: Record<string, string> = { most: 'dipMost', from: 'dipFrom' }
        const legacy = names[String(path[2])]
        if (typeof legacy === 'string') path.splice(1, 2, legacy)
      }
    }
    const name = path.join('.')
    // An older file is told the limit in the unit that it is written in.
    const inRadians = name === 'orbit.turnSpeed' && format === 1
    const said = inRadians && issue.code === 'too_big' ? { ...issue, maximum: fastestTurn } : issue
    const requirement = describeZodIssue(said, {
      too_small: (finding) =>
        finding.code === 'too_small' && finding.origin === 'string' ? 'must be at least ' + finding.minimum : undefined,
      invalid_union: (finding) => finding.message,
    })
    return { path, message: `"${name || 'cameras'}" ${requirement}.`, fix: '' }
  },
})

/** Validate 3D camera settings and fill in defaults.
 * @param data - Camera overrides, with turn speed in radians per second for the default format.
 * @example `cameras3D({ shoulder: { leadSeconds: 0.05 } })`
 */
export function cameras3D(data: unknown = {}): CameraSettings {
  // Code without a format keeps radian turn speeds but starts with the new framing defaults.
  if (data && typeof data === 'object' && !Array.isArray(data) && !('format' in data)) data = { softZone: {}, ...data }
  const parsed = contentValue(camerasKind, data)
  return Object.fromEntries(
    Object.entries(parsed).filter(([key]) => !['kind', 'id', 'format', 'uid'].includes(key)),
  ) as CameraSettings
}
