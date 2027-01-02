import { contentValue } from '@automataframework/core'
import { baseFigureTemplate } from '@automataframework/characters/author'
import template from './sample-template.json' with { type: 'json' }
import { config } from './tools.ts'
import { figure } from './figure.ts'

if (contentValue(baseFigureTemplate, template).model !== figure.model) throw Error('Unknown sample model')
const step = config.modules[0]!.builds![0]!
const result = await step.run([], {
  folder: process.cwd(),
  environment: {},
  say: () => {},
  signal: new AbortController().signal,
})
if (!result.ok) throw Error(step.name)
