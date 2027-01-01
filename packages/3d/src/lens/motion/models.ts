import { figureOffset } from '../../shaders/shared/layout.ts'

type Part = { model: Float32Array; prior: Float32Array }

// Retro draw records stop after the current model, so bind the previous one separately.
export function modelHistory() {
  let latest = new Map<number, Part[]>()
  return () => {
    const previous = latest
    latest = new Map()
    return {
      remember(draw: Float32Array) {
        const owner = draw[figureOffset.owner]!
        const model = draw.slice(figureOffset.model, figureOffset.previousClip)
        if (!owner) return model
        const parts = latest.get(owner) ?? []
        const prior = model.slice()
        parts.push({ model, prior })
        latest.set(owner, parts)
        return prior
      },
      // Wait for every draw before matching parts. A changed count makes the order ambiguous.
      finish() {
        for (const [owner, parts] of latest) {
          const last = previous.get(owner)
          if (last?.length !== parts.length) continue
          for (const [index, part] of parts.entries()) part.prior.set(last[index]!.model)
        }
      },
    }
  }
}
