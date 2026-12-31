import type { Problem } from '@automataframework/core'

type Spend = {
  estimateUsd: number
  budgetUsd: number | undefined
  confirmUsd: number | undefined
  label: string
}

const valid = (amount: number) => Number.isFinite(amount) && amount >= 0

const refuse = (message: string): Problem => ({ file: '', line: 0, message, fix: '' })

export function gate({ estimateUsd, budgetUsd, confirmUsd, label }: Spend): Problem | undefined {
  if (
    !valid(estimateUsd) ||
    (budgetUsd !== undefined && !valid(budgetUsd)) ||
    (confirmUsd !== undefined && !valid(confirmUsd))
  )
    return refuse('Use finite, non-negative dollar amounts.')
  if (estimateUsd === 0) return
  if (budgetUsd === undefined) return refuse('Set budgetUsd in adapters.json before paying for assets.')
  const estimate = label + ' would cost about $' + estimateUsd + '. '
  if (estimateUsd > budgetUsd) return refuse(estimate + 'The limit for one run is $' + budgetUsd + '.')
  if (confirmUsd === undefined || confirmUsd < estimateUsd)
    return refuse(estimate + 'Add --confirm ' + estimateUsd + ' to pay.')
  if (confirmUsd > budgetUsd) return refuse('--confirm is above the limit of $' + budgetUsd + ' for one run.')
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
  const limit = units(confirmUsd)
  let total = 0n
  return {
    charge(usd: number) {
      if (!valid(usd)) throw stop
      const next = total + units(usd)
      if (next > limit) throw stop
      total = next
    },
    spent() {
      return Number(total + 'e-324')
    },
  }
}
