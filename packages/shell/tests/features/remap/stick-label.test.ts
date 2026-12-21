import { expect, test } from 'bun:test'
import { shellLanguages } from '../../../src/features/languages/languages.ts'
import { stickLabel } from '../../../src/features/remap/stick-label.ts'
import { createWords } from '../../../src/features/words/words.ts'

const labels = (text: string) => text.toLowerCase().split(/[,、，] */)

for (const language of shellLanguages)
  test(`G26: stick labels in ${language}`, async () => {
    const pack = (await import(`../../../messages/${language}.json`)).default as Record<string, string>
    const { word } = createWords(
      { game: { stickKeys: () => 'Custom' }, shell: {} },
      () => language,
      () => pack,
    )
    const move = { kind: 'stick' as const, id: 'move', label: 'move', keys: [], pad: [] }
    const horizontal = { ...move, axis: 'horizontal' as const }
    const vertical = { ...move, axis: 'vertical' as const }
    const directions = pack.stickKeys!.split(/[,、，] */)
    expect(labels(stickLabel(horizontal, ['KeyA', 'KeyD'], word))).toEqual(
      directions.slice(0, 2).map((part) => part.replace('{left}', 'A').replace('{right}', 'D').toLowerCase()),
    )
    expect(labels(stickLabel(vertical, ['KeyW', 'KeyS'], word))).toEqual(
      directions.slice(2).map((part) => part.replace('{up}', 'W').replace('{down}', 'S').toLowerCase()),
    )
    expect(stickLabel(horizontal, ['ArrowLeft', 'ArrowRight'], word)).toBe(pack.arrowsHorizontal!)
    expect(stickLabel(vertical, ['ArrowUp', 'ArrowDown'], word)).toBe(pack.arrowsVertical!)
    expect(stickLabel(move, [], word)).toBe('–')
    expect(stickLabel(move, ['KeyA', 'KeyD', 'KeyW', 'KeyS'], word)).toBe('Custom')
  })
