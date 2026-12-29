import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { validateAppearance } from '../src/recipe-files/palette.ts'

const recipe = JSON.parse(readFileSync(new URL('../../../docs/examples/appearance3D.json', import.meta.url), 'utf8'))

test('recipe findings keep their field names, bounds, alternatives and fixes', async () => {
  const result = await validateAppearance({
    ...recipe,
    kind: 'other',
    seed: 'x',
    skin: false,
    colours: false,
    outfit: null,
    hair: { ...recipe.hair, id: 'Bad', guide: [], taper: 2, locks: 0, wave: -1, base: undefined },
    extra: 1,
    other: 2,
  })
  if (result.ok) throw Error('Expected an invalid recipe')
  expect(result.problems.map(({ message, fix }) => [message, fix])).toEqual([
    ['"kind" must be appearance3D.', ''],
    ['"seed" needs a value of type number.', ''],
    ['"skin" must be source or a colour written as #rrggbb.', ''],
    ['"colours" must be custom, resurrect64 or a palette file.', ''],
    ['"outfit" needs a garment list or an outfit id.', 'Use [] for a bare figure.'],
    ['"hair.id" Use a lowercase name starting with a letter.', ''],
    ['"hair.taper" must be at most 1.', ''],
    ['"hair.locks" must be more than 0.', ''],
    ['"hair.guide" needs at least 2 items.', ''],
    ['"hair.wave" must be at least 0.', ''],
    ['"hair.base" is missing.', 'Add it.'],
    ['"extra" is an unknown field.', 'Remove it.'],
    ['"other" is an unknown field.', 'Remove it.'],
  ])
})

test('recipe format and outfit stations have their own instructions', async () => {
  const old = await validateAppearance({ format: 1 })
  expect(old).toMatchObject({
    ok: false,
    problems: [{ message: 'Use format 2 and replace garment with an outfit list.', fix: '' }],
  })
  const changed = structuredClone(recipe)
  changed.outfit[0].panels[0].along[0].at = false
  const result = await validateAppearance(changed)
  expect(result).toMatchObject({
    ok: false,
    problems: [{ message: '"outfit.0.panels.0.along.0.at" needs a spine landmark or a share from 0 to 1.', fix: '' }],
  })
})
