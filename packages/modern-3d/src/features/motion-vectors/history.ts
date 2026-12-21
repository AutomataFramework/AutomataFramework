export function poseHistory3D() {
  let previous = new Map<number, Float32Array>()
  return () => {
    const last = previous
    previous = new Map()
    return (data: Float32Array) => {
      const owner = data[35]!
      const pose = data.slice(80, 864)
      data.set(last.get(owner) ?? pose, 880)
      previous.set(owner, pose)
    }
  }
}
