/**
 * Chooses an integer cell size that yields close to 264 cells.
 * @param keep - Available pixel span.
 */
export function cell(keep: number) {
  const lower = Math.max(1, Math.floor(keep / 264))
  return Math.abs(keep / lower - 264) < Math.abs(keep / (lower + 1) - 264) ? lower : lower + 1
}
