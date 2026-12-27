/** Sets the delay before local inputs take effect. */
export const inputDelayTicks = 2
/** Bounds how far a session can rewind. */
export const mostRollbackTicks = 12
/** Sets the snapshot count needed for the rollback window. */
export const mementoCount = mostRollbackTicks + 1
/** Sets the interval between state hash checks. */
export const hashEveryTicks = 30
/** Limits how many ticks a session can catch up at once. */
export const mostCatchUpTicks = 10
/** Caps the length of a rollback play session in ticks. */
export const mostPlayTicks = 36_000
/** Sets the tolerated lead before a peer slows down. */
export const driftTicks = 30
/** Sets the interval for skipping ticks while ahead. */
export const skipEveryTicks = 10
