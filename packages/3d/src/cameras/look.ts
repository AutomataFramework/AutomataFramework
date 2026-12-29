import { type Simulation, stick as readStick, type Vector2D } from '@automataframework/core'
import type { CameraSettings } from '../camera-content/settings.ts'

/** Separates stick, drag and mouse input for looking around. */
export type LookInput = { stick: Vector2D; drag: Vector2D; mouse: Vector2D }
/** Read stick, drag and mouse input for turning the camera.
 * @param simulation - Running game.
 * @param names - Overrides for the three action names.
 * @param player - Zero-based player number.
 * @example `readLook(simulation)`
 */
export function readLook(
  simulation: Simulation,
  names: Partial<Record<keyof LookInput, string>> = {},
  player = 0,
): LookInput {
  function read(action: string) {
    const [x, y] = readStick(simulation, action, player)
    return { x, y }
  }
  return {
    stick: read(names.stick ?? 'look'),
    drag: read(names.drag ?? 'look-drag'),
    mouse: read(names.mouse ?? 'look-mouse'),
  }
}
type LookSettings = CameraSettings['look']
function approach(speed: number, wanted: number, settings: LookSettings, seconds: number) {
  const rate = Math.abs(wanted) < Math.abs(speed) ? settings.slowDown : settings.speedUp
  const step = rate * seconds
  return speed < wanted ? Math.min(speed + step, wanted) : Math.max(speed - step, wanted)
}
/**
 * Update the camera's stick speed and keep this tick's turns separate for aim help.
 * @param speed - Stick velocity to update.
 * @param input - Look movement by device.
 * @param settings - Sensitivity and dead zone settings.
 * @param seconds - Elapsed time in seconds.
 */
export function lookTurns(speed: Vector2D, input: LookInput, settings: LookSettings, seconds: number): LookInput {
  const { stick, drag, mouse } = input
  const { stickDeadZone: deadZone, stickSpeed, dragSpeed, mouseSpeed, flipVertical } = settings
  const length = Math.sqrt(stick.x * stick.x + stick.y * stick.y)
  const scale = length <= deadZone ? 0 : (Math.min(1, length) - deadZone) / ((1 - deadZone) * length)
  const vertical = flipVertical ? 1 : -1
  speed.x = approach(speed.x, stick.x * scale * stickSpeed.x, settings, seconds)
  speed.y = approach(speed.y, stick.y * scale * stickSpeed.y * vertical, settings, seconds)
  return {
    stick: { x: speed.x * seconds, y: speed.y * seconds },
    drag: { x: drag.x * dragSpeed, y: drag.y * dragSpeed * vertical },
    mouse: { x: mouse.x * mouseSpeed, y: mouse.y * mouseSpeed * vertical },
  }
}
