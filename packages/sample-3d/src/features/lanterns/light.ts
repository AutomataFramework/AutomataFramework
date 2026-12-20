import {
  content,
  length3D,
  createRuleManager,
  flagOf,
  hint,
  isDown,
  marker,
  playSound,
  type RulesFile,
  type RuleMemory,
  type Vector3D,
} from '@automataframework/core'
import { completeGoal, goalStatus, type GoalsFile } from '@automataframework/extensions/goals'
import type { Blockers } from '@automataframework/extensions/paths'
import { setPortal3D } from '@automataframework/worlds/play'
import type { Harbour } from '../world/harbour.ts'

export const holdTicks = 18
export function posts(world: Harbour) {
  return world.scene.objects
    .filter((object) => object.model === 'harbour/lantern')
    .map(({ parent, world: transform }) => ({
      id: parent!,
      position3D: { x: transform[12]!, y: transform[13]! + 2, z: transform[14]! },
    }))
}
export function lanterns(world: Harbour) {
  const rules = createRuleManager()
  rules.registerTrigger('light')
  rules.addRules(content<RulesFile>('rules'))
  const goals = content<GoalsFile>('goals')
  const places = posts(world)
  return {
    goals,
    update(
      game: { memory: RuleMemory; blockers: Blockers; held: number; count: string },
      keeper: Vector3D,
      tick: number,
    ) {
      const { memory, blockers } = game
      let holding = false
      let count = 0
      for (const { id, position3D } of places) {
        const distance = length3D({ x: position3D.x - keeper.x, y: 0, z: position3D.z - keeper.z })
        let lit = goalStatus(goals, memory, id) === 'done'
        const near = distance <= 2 && Math.abs(keeper.y - position3D.y) < 1.6
        if (!lit && near && (isDown('act') || isDown('use'))) {
          holding = true
          if (++game.held === holdTicks) {
            lit = completeGoal(goals, memory, id)
            playSound(id, { position3D })
            rules.fire(memory, 'light', { tick })
            if (flagOf(memory, 'open')) {
              setPortal3D(blockers, 'gate', false)
              playSound('gate', { position3D: world.gate.position3D })
            }
          }
        }
        if (lit) {
          count++
          if (tick % 120 === 0) playSound(id, { position3D, volume: 0.15 })
        }
        if (distance < 7) {
          hint({
            label: lit ? 'lit' : 'light',
            thing: id,
            at: position3D,
            hold: lit ? 1 : near && holding ? game.held / holdTicks : 0,
          })
          marker({ kind: 'goal', position3D: { ...position3D, x: position3D.x + 1.7, y: 5.2 }, label: id })
        }
      }
      if (!holding) game.held = 0
      game.count = count + ' / ' + places.length
    },
  }
}
