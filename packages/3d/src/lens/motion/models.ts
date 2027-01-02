import { figureOffset, floatsPerRow, priorBasis, uniformRow } from '../../shaders/shared/layout.ts'

type Part = { model: Float32Array; draw: Float32Array }

function writePrior(draw: Float32Array, model: Float32Array) {
  for (const [column, start] of priorBasis.entries())
    for (let row = 0; row < 3; row++) draw[uniformRow(start + row).w] = model[column * floatsPerRow + row]!
  draw.set(model.subarray(3 * floatsPerRow), figureOffset.splatSettings)
}

export function modelHistory() {
  let latest = new Map<number, Part[]>()
  return () => {
    const previous = latest
    latest = new Map()
    return {
      remember(draw: Float32Array) {
        const owner = draw[figureOffset.owner]!
        const model = draw.subarray(figureOffset.model, figureOffset.previousClip)
        if (!owner) return writePrior(draw, model)
        const parts = latest.get(owner) ?? []
        parts.push({ model, draw })
        latest.set(owner, parts)
      },
      // Wait for every draw before matching parts. A changed count makes the order ambiguous.
      finish() {
        for (const [owner, parts] of latest) {
          const last = previous.get(owner)
          for (const [index, part] of parts.entries())
            writePrior(part.draw, last?.length === parts.length ? last[index]!.model : part.model)
        }
      },
    }
  }
}
