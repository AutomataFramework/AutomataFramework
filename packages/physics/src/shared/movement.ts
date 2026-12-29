import { field, secondOrderCeiling, secondsFromTicks, type ContentKind } from '@automataframework/core'
import { z } from 'zod'

const amount = z.number().nonnegative()
const ticks = z.int().nonnegative()
export function responseFields(spatial: boolean) {
  const length = spatial ? 'metre' : 'pixel'
  const acceleration = spatial ? 'metrePerSecondSquared' : 'pixelPerSecondSquared'
  return {
    dynamics: field(z.enum(['linear', 'secondOrder']).default(spatial ? 'secondOrder' : 'linear'), {
      label: 'Steering model',
    }),
    responseFrequency: field(z.number().positive().default(1.8), { label: 'Steering frequency', unit: 'hertz' }),
    dampingRatio: field(amount.default(0.5), { label: 'Steering damping', unit: 'share' }),
    groundedDampingMultiplier: field(amount.default(1.5), {
      label: 'Ground damping multiplier',
      unitless: 'Times steering damping',
    }),
    groundedInitialResponse: field(amount.default(0.3), { label: 'Ground initial response', unit: 'share' }),
    airDampingMultiplier: field(amount.min(1.4).default(1.4), {
      label: 'Air damping multiplier',
      unitless: 'Times steering damping',
    }),
    airDeceleration: field(amount.default(spatial ? 20 : 320), { label: 'Braking in air', unit: acceleration }),
    fallGravity: field(spatial ? amount.nullable().default(28) : amount.optional(), {
      label: 'Gravity in air',
      unit: acceleration,
    }),
    jumpIgnoreSupportTicks: field(ticks.default(4), { label: 'Ignore support after a jump', unit: 'tick' }),
    supportGraceTicks: field(ticks.default(15), { label: 'Keep ground steering after an edge', unit: 'tick' }),
    landAirTicks: field(ticks.default(4), { label: 'Lands after air time of', unit: 'tick' }),
    landCooldownTicks: field(ticks.default(6), { label: 'Time between landings', unit: 'tick' }),
    landStepUp: field(amount.nullable().default(spatial ? 0.5 : 8), {
      label: 'Minimum rise onto a ledge',
      unit: length,
    }),
    walkStepDistance: field(
      z
        .number()
        .positive()
        .default(spatial ? 0.7 : 11.2),
      { label: 'Walking step length', unit: length },
    ),
    walkShare: field(amount.max(1).default(0.4), { label: 'Walking share of full speed', unit: 'share' }),
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function upgradeMovement(spatial: boolean) {
  return (file: unknown) => {
    if (!record(file)) return file
    const { movement = {}, floating = {} } = file
    if (!record(movement) || !record(floating)) return file
    return {
      ...file,
      floating: spatial ? { probeRays: 5, ...floating } : floating,
      movement: {
        dynamics: 'linear',
        airSteer: 0.35,
        jumpIgnoreSupportTicks: 0,
        supportGraceTicks: 0,
        jumpSpeed: spatial ? 6.5 : 104,
        apexSpeed: spatial ? 1 : 16,
        ...(spatial && { fallGravity: null, leanFrequency: 3.5, leanDampingRatio: 0.9, leanSupportTicks: 12 }),
        landAirTicks: 6,
        landCooldownTicks: 0,
        landStepUp: null,
        walkStepDistance: movement.stepDistance ?? (spatial ? 1.4 : 22.4),
        ...movement,
      },
    }
  }
}

type Movement = { id: string; kind: string; floating: { hoverFrequency: number; dampingRatio: number } }
export const checkHover: NonNullable<ContentKind<Movement>['check']> = ({ id, kind, floating }, project) => {
  const ceiling = secondOrderCeiling(floating.dampingRatio, secondsFromTicks(1))
  if (floating.hoverFrequency <= ceiling) return []
  return [
    {
      file: project.find(kind, id) ?? id,
      path: ['floating', 'hoverFrequency'],
      message: 'Hover above ' + ceiling.toFixed(2) + ' Hz runs softer than authored at this damping ratio.',
      fix: 'Lower hoverFrequency or dampingRatio to preserve the authored response.',
    },
  ]
}
