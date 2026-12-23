/** Runs every item even when some throw. Then throws one error that lists each failure, also those of an inner call. */
export function stopAll(items: Iterable<() => void>) {
  const errors: unknown[] = []
  for (const stop of items) {
    try {
      stop()
    } catch (error) {
      if (error instanceof AggregateError) errors.push(...error.errors)
      else errors.push(error)
    }
  }
  if (errors.length) throw new AggregateError(errors, 'Could not stop all resources')
}
