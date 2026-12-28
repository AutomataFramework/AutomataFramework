import { suppliedBytes } from './figure-input.ts'
import { automataBase } from '@automataframework/base-figures'
import { memoryFolder } from '@automataframework/core'
import { defaultTemplate, shapeBody as shapePrepared, type Appearance } from '../src/author.ts'

export const files = { project: memoryFolder(), supplied: memoryFolder(suppliedBytes) }

export function shapeBody(id: string, body: Appearance['body']) {
  const template = defaultTemplate(id)
  const bytes = suppliedBytes[automataBase.find((entry) => entry.id === id)!.asset.path]!
  return shapePrepared({ id, template, bytes }, body)
}
