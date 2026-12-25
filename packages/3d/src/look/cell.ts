export function cell3D(keep: number) {
  const target = 264
  const lower = Math.max(1, Math.floor(keep / target))
  return Math.abs(keep / lower - target) < Math.abs(keep / (lower + 1) - target) ? lower : lower + 1
}
