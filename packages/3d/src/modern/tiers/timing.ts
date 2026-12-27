/**
 * Creates a timing helper that checks timestamp query support.
 * @param device - GPU device to measure.
 */
export function gpuTiming(device?: GPUDevice) {
  const supported = device?.features.has('timestamp-query') ?? false
  return {
    supported,
    milliseconds(start: number, end: number, timestamps?: BigUint64Array) {
      if (supported && timestamps?.length === 2 && timestamps[1]! > timestamps[0]!)
        return Number(timestamps[1]! - timestamps[0]!) / 1e6
      return end - start
    },
  }
}
