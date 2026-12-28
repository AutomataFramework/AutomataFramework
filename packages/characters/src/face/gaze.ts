import {
  angleOf,
  clamp,
  findSubject,
  arcCosine,
  multiplyQuaternions,
  type Quaternion,
  sine,
  subtract3D,
  type ModifierTarget,
  type Simulation,
  type Vector3D,
} from '@automataframework/core'
import { transform, type Figure, type Matrix4 } from '@automataframework/3d/scene'
import { turn, type Frame3D } from '../gait/frame.ts'

export function gazePoint(frame: Frame3D, target: ModifierTarget, figure: Figure, simulation?: Simulation) {
  if ('position3D' in target) return target.position3D
  if ('subject' in target) {
    const place = simulation && findSubject(simulation, target.subject)?.place
    return place && 'z' in place ? place : undefined
  }
  const socket = figure.sockets?.find(({ id }) => id === target.socket)
  if (!socket) throw Error('Choose a socket on ' + figure.id + ': ' + target.socket)
  return frame.place(socket.joint, socket.position3D)
}

export function lookAt(frame: Frame3D, point: Vector3D, maxDegrees = 25) {
  const delta = subtract3D(point, frame.place('head'))
  const matrix = frame.root
  const x = delta.x * matrix[0]! + delta.z * matrix[2]!
  const y = delta.y
  const z = delta.x * matrix[8]! + delta.z * matrix[10]!
  const radial = Math.sqrt(x * x + y * y)
  const angle = angleOf(radial, z)
  const eyes = clamp((maxDegrees * arcCosine(-1)) / 180, 0, angle)
  const horizontal = radial ? x / radial : 1
  const vertical = radial ? y / radial : 0
  // A single cone also limits diagonal turns. The head's bind axis varies between rigs.
  if (angle > eyes) {
    const axis = transform(matrix, { x: -vertical, y: horizontal, z: 0 }, 0)
    frame.rotateAround('head', axis, clamp(angle - eyes, 0, 1.25))
  }
  return { gaze: { x: horizontal * angle, y: vertical * angle }, eyeGaze: { x: horizontal * eyes, y: vertical * eyes } }
}

// Keep the lid's long axis aligned with the eye line even when the head rolls.
export function faceRotation(skin: Matrix4) {
  const horizontal = Math.sqrt(skin[8]! ** 2 + skin[10]! ** 2)
  const yaw = horizontal ? angleOf(skin[8]!, skin[10]!) : angleOf(-skin[2]!, skin[0]!)
  const pitch = angleOf(-skin[9]!, horizontal)
  const roll = horizontal ? angleOf(skin[1]!, skin[5]!) : 0
  return multiplyQuaternions(turn('y', yaw), multiplyQuaternions(turn('x', pitch), turn('z', roll)))
}

// A capsule viewed end-on is a disc. Fit its full radius inside the shrinking ellipse.
export function iris(
  skin: Matrix4,
  rotation: Quaternion,
  eye: Vector3D,
  gaze: { x: number; y: number },
  pupil: number,
  height: number,
) {
  const width = 0.024
  const radius = clamp(0.004 + 0.005 * pupil, 0, height)
  const x = sine(gaze.x)
  const y = sine(gaze.y)
  const travel = (1 - radius / height) / clamp(Math.sqrt(x * x + y * y), 0.5, 2)
  const rotation3D = multiplyQuaternions(rotation, turn('x', arcCosine(0)))
  const centre = { x: eye.x + width * travel * x, y: eye.y + height * travel * y, z: eye.z + 0.003 }
  const disc = (position: Vector3D, across: number, high: number, color: string) => ({
    mouth: false,
    position3D: transform(skin, position),
    rotation3D,
    scale3D: { x: 2 * across, y: 0.001, z: 2 * high },
    color,
  })
  return [disc(eye, width, height, '#eee6db'), disc(centre, radius, radius, '#30251f')]
}
