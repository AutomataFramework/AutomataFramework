import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'bun:test'
import { secondOrderCeiling, secondsFromTicks } from '../packages/core/src/index.ts'
import { squashSettings } from '../packages/core/src/feel/squash.ts'
import { cameras3D } from '../packages/3d/src/camera-content/settings.ts'
import { footPlant, armReach, headLook } from '../packages/3d/src/pose/responses.ts'
import { starterMovement, starterTurn } from '../packages/create-automata/template-3d/src/responses.ts'
import { walkerTurn } from '../packages/worlds/src/agents/walker.ts'

test('follow cameras and the 3D starter use deterministic maths and the fixed clock', () => {
  const folders = ['packages/3d/src/follow-look', 'packages/create-automata/template-3d/src']
  const files = folders.flatMap((folder) =>
    readdirSync(folder)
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
const responses = [
  ...Object.entries({
    'camera look': camera.look.response,
    'camera follow': camera.follow.response,
    'camera lead': camera.follow.leadResponse,
    'ground anchor': camera.anchor.response,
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
  }).map(([name, settings]) => ({ name, settings, seconds: secondsFromTicks(1) })),
  { name: 'shortest squash', settings: squashSettings(1), seconds: secondsFromTicks(1) },
  { name: 'nine-tick squash', settings: squashSettings(9), seconds: secondsFromTicks(1) },
  { name: 'ten-tick squash', settings: squashSettings(10), seconds: secondsFromTicks(1) },
]

for (const { name, settings, seconds } of responses) {
  test(name + ' stays within its frequency ceiling at its run rate', () => {
    expect(settings.frequency).toBeLessThanOrEqual(secondOrderCeiling(settings.dampingRatio, seconds))
  })
}
