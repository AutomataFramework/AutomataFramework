import { figureOffset } from '../../shaders/shared/layout.ts'

// Retro draw records stop after the current model, so bind the previous one separately.
export function modelHistory() {
  let latest = new Map<number, Float32Array>()
  return () => {
    const previous = latest
    latest = new Map()
    return (draw: Float32Array) => {
      const owner = draw[figureOffset.owner]!
      const model = draw.slice(figureOffset.model, figureOffset.previousClip)
      latest.set(owner, model)
      return previous.get(owner) ?? model
    }
  }
}
