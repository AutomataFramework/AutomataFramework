import { z } from 'zod'
import type { SecondOrderSettings } from './second-order.ts'
import { ticksPerSecond } from '../numbers/timers.ts'
import { field } from '../fields/field.ts'

/**
 * Validates response settings and labels the controls for the inspector.
 * @param defaults - Values for omitted fields.
 */
export function secondOrderSchema(defaults: SecondOrderSettings) {
  return z.strictObject({
    frequency: field(z.number().min(0.0001).max(ticksPerSecond).prefault(defaults.frequency), {
      label: 'Frequency',
      unit: 'hertz',
    }),
    dampingRatio: field(z.number().min(0).max(4).prefault(defaults.dampingRatio), {
      label: 'Damping ratio',
      unitless: 'Relative to critical damping',
    }),
    initialResponse: field(
      z
        .number()
        .min(-2)
        .max(2)
        .prefault(defaults.initialResponse ?? 0),
      { label: 'Initial response', unitless: 'Target velocity multiplier' },
    ),
  })
}
