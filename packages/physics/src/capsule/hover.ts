import { clamp, secondOrderStep } from '@automataframework/core'

type HoverRules = {
  hoverFrequency: number
  dampingRatio: number
  heightTolerance: number
  settleSpeed: number
  maxUpSpeed: number
  maxDownSpeed: number
  edgeSlop?: number
  edgeSpeedBonus?: number
  edgeExtraSpeed?: number
}
type HoverInput = { error: number; along: number; edgeShare: number; seconds: number; riding?: boolean }
type HoverResult = { held: boolean; settled: boolean; speed: number }

export function hoverSpeed(rules: HoverRules, { error, along, edgeShare, seconds, riding }: HoverInput): HoverResult {
  const heightRoom = rules.heightTolerance + (rules.edgeSlop ?? 0) * edgeShare
  const speedRoom = rules.settleSpeed + (rules.edgeSpeedBonus ?? 0) * edgeShare
  const held = riding || (error >= -heightRoom && along <= speedRoom + (rules.edgeExtraSpeed ?? 0))
  if (!held || (!riding && along > rules.settleSpeed)) return { held, settled: false, speed: along }
  if (Math.abs(error) <= heightRoom && Math.abs(along) <= rules.settleSpeed) return { held, settled: true, speed: 0 }

  const step = secondOrderStep({ frequency: rules.hoverFrequency, dampingRatio: rules.dampingRatio }, seconds)
  const spring = (step.seconds * error) / step.stableK2
  const damping = -along * clamp((step.seconds * step.k1) / step.stableK2, 0, 1)
  return { held, settled: false, speed: clamp(along + spring + damping, -rules.maxDownSpeed, rules.maxUpSpeed) }
}
