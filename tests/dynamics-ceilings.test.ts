import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'bun:test'
import { secondOrderCeiling, secondsFromTicks } from '../packages/core/src/index.ts'
import { followSettings } from '../packages/2d/src/camera/follow.ts'
import { squashSettings } from '../packages/core/src/feel/squash.ts'
import { eyes, eyeSeconds, headGaze, expression, gaitIntent } from '../packages/characters/src/gait/responses.ts'
import { meterFill, sliceSeconds, stickReturn } from '../packages/shell/src/lib/response.ts'
import { cameras3D } from '../packages/3d/src/camera-content/settings.ts'
import { footPlant, armReach, headLook } from '../packages/3d/src/pose/responses.ts'
import { railFollow } from '../packages/3d/src/camera-rig/poses.ts'
import { starterMovement, starterTurn } from '../packages/create-automata/template-3d/src/responses.ts'
import { walkerTurn } from '../packages/worlds/src/agents/walker.ts'
import { movement3D } from '../packages/physics/src/world/movement.ts'
import { movement2D } from '../packages/physics/src/world-2d/movement.ts'
import { steeringResponse } from '../packages/physics/src/capsule/steer.ts'

import { curves, response } from '../packages/cloth/src/strands/curves.ts'

test('follow cameras and the 3D starter use deterministic maths and the fixed clock', () => {
  const folders = ['packages/3d/src/follow-look', 'packages/create-automata/template-3d/src']
  const files = folders.flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.ts'))
      .map((name) => folder + '/' + name),
  )
  for (const file of files) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(code, file).not.toMatch(
      /Math\.(a?sin|a?cos|a?tan|atan2|pow|exp|log|hypot|random)\b|\*\*|\b(Date|performance)\b|\b60\b/,
    )
    expect(code, file).not.toMatch(/Math\.(min|max)\(\s*Math\.(min|max)\(/)
  }
})

const camera = cameras3D({ format: 4 })
const spatial = movement3D({}).movement
const seconds = secondsFromTicks(1)
const responses = [
  ...Object.entries(curves).flatMap(([region, curve]) =>
    curve.flatMap(({ depth }, index) => {
      const next = curve[index + 1]
      return (next ? [depth, (depth + next.depth) / 2] : [depth]).map((at) => ({
        name: region + ' strand at depth ' + at,
        settings: response(curve, at),
        seconds: seconds / 4,
      }))
    }),
  ),
  { name: 'eyes', settings: eyes, seconds: eyeSeconds },
  { name: 'headGaze', settings: headGaze, seconds },
  { name: 'expression', settings: expression, seconds },
  { name: 'gaitIntent', settings: gaitIntent, seconds },
  ...[2, 4, 5.5].map((ticks) => ({
    name: ticks + '-tick 2D camera follow',
    settings: followSettings(ticks),
    seconds: secondsFromTicks(1),
  })),
  { name: 'meter fill', settings: meterFill, seconds: sliceSeconds },
  { name: 'floating stick return', settings: stickReturn, seconds: sliceSeconds },
  ...[movement2D({}), movement3D({})].flatMap(({ kind, movement }) => [
    { name: kind + ' ground steering', settings: steeringResponse(movement, true), seconds },
    { name: kind + ' air steering', settings: steeringResponse(movement, false), seconds },
  ]),
  {
    name: 'capsule turn',
    settings: { frequency: spatial.turnFrequency, dampingRatio: spatial.turnDampingRatio },
    seconds,
  },
  {
    name: 'capsule lean',
    settings: { frequency: spatial.leanFrequency, dampingRatio: spatial.leanDampingRatio },
    seconds,
  },
  ...Object.entries({
    'camera look': camera.look.response,
    'camera follow': camera.follow.response,
    'camera lead': camera.follow.leadResponse,
    'ground anchor': camera.anchor.response,
    'rail follow': railFollow,
    'arm recovery': camera.arm.recoverResponse,
    'field of view': camera.feel.widenResponse,
    'orbit dip': camera.orbit.dip.response,
    'shoulder dip': camera.shoulder.dip.response,
    'first person dip': camera.firstPerson.dip.response,
    'first person roll': camera.firstPerson.rollResponse,
    'first person bob': camera.firstPerson.bobResponse,
    'first person sprint': camera.firstPerson.sprintResponse,
    footPlant,
    armReach,
    headLook,
    walkerTurn,
    starterMovement,
    starterTurn,
  }).map(([name, settings]) => ({ name, settings, seconds })),
  { name: 'shortest squash', settings: squashSettings(1), seconds },
  { name: 'nine-tick squash', settings: squashSettings(9), seconds },
  { name: 'ten-tick squash', settings: squashSettings(10), seconds },
]

for (const { name, settings, seconds: interval } of responses) {
  test(name + ' stays within its frequency ceiling at its run rate', () => {
    expect(settings.frequency).toBeLessThanOrEqual(secondOrderCeiling(settings.dampingRatio, interval))
  })
}
