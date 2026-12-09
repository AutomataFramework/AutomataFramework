// Step 7, criterion 1 (plan audit 1, I2): the Language list's pick hands the language to `host.changeLanguage`, which
// decides whether to ask "Keep it?". The list sets no language itself and knows nothing else of the question.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const list = readFileSync(join(import.meta.dir, '../../../src/features/screens/List.svelte'), 'utf8')
const languages = list.slice(
  list.indexOf("item.from === 'languages'"),
  list.indexOf("{:else if item.from === 'saves'}"),
)

test("the Language list's pick calls host.changeLanguage(code) and sets no language itself", () => {
  expect(languages).toContain('onclick={() => host.changeLanguage(code)}')
  expect(list).not.toContain("'language'")
})
