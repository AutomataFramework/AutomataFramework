/** Tracks the value and velocity of a spring. Legacy: prefer stepSecondOrder. */
export type Spring = { value: number; velocity: number }

/**
 * Advances a spring towards a target. Legacy: prefer stepSecondOrder.
 * @param spring - Spring state to update.
 * @param target - Desired resting value.
 * @param seconds - Elapsed time in seconds.
 */
export function springToward(
  spring: Spring,
  target: number,
  { speed, bounce }: { speed: number; bounce: number },
  seconds: number,
): Spring {
  if (!(speed >= 0 && speed <= 10)) throw new RangeError('Choose a spring speed from 0 to 10.')
  if (!(bounce >= 0 && bounce <= 1)) throw new RangeError('Choose a bounce from 0 to 1.')
  const rate = 6.283185307179586 * speed
  spring.velocity += (rate * rate * (target - spring.value) - 2 * (1 - bounce) * rate * spring.velocity) * seconds
  spring.value += spring.velocity * seconds
  return spring
}
