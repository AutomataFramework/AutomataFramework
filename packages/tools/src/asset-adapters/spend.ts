import type { Problem } from '@automataframework/core'

type Spend = {
  estimateUsd?: number
  perCallUsd?: number
  confirmUsd?: number
  budgetUsd?: number
  dryRun?: boolean
}

const valid = (amount: number) => Number.isFinite(amount) && amount >= 0

const refuse = (message: string, fix: string) => [{ file: '', line: 0, message, fix }]

export function gate({ estimateUsd, perCallUsd, confirmUsd, budgetUsd, dryRun }: Spend): Problem[] {
  if ([estimateUsd, perCallUsd, confirmUsd, budgetUsd].some((amount) => amount !== undefined && !valid(amount)))
    return refuse('Use finite, non-negative dollar amounts.', 'Check the price, budget and confirmation.')
  if (dryRun) return []
  const cost = estimateUsd ?? perCallUsd
  if (cost === undefined) return refuse('The cost of this call is unknown.', 'Set perCallUsd in adapters.json.')
  if (cost === 0) return []
  if (budgetUsd !== undefined && cost > budgetUsd)
    return refuse('This call exceeds the $' + budgetUsd + ' budget.', 'Choose a cheaper adapter.')
  if (confirmUsd === undefined)
    return refuse('This call could cost $' + cost + '.', 'Run again with --confirm-usd ' + cost + '.')
  if (confirmUsd < cost)
    return refuse('This call exceeds the confirmed $' + confirmUsd + '.', 'Confirm at least $' + cost + '.')
  if (budgetUsd !== undefined && confirmUsd > budgetUsd)
    return refuse('The confirmation exceeds the $' + budgetUsd + ' budget.', 'Lower --confirm-usd to the budget.')
  return []
}

// Number.MIN_VALUE is 5e-324. Count units of 1e-324 so decimal sums such as 0.1 + 0.2 hit the cap exactly.
function units(amount: number) {
  const [digits, power] = amount.toExponential().split('e')
  const integer = digits!.replace('.', '')
  return BigInt(integer) * 10n ** BigInt(324 + Number(power) - (integer.length - 1))
}

export function meter(confirmUsd: number) {
  const stop = Error('Stopped before spending more than $' + confirmUsd + '.')
  if (!valid(confirmUsd)) throw stop
  let remaining = units(confirmUsd)
  return (costUsd: number) => {
    if (!valid(costUsd)) throw stop
    const charge = units(costUsd)
    if (charge > remaining) throw stop
    remaining -= charge
  }
}
