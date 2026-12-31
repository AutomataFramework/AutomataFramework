import type { FolderFiles, Play } from '@automataframework/core'
import { z } from 'zod'
import type { Finding } from '../report.ts'

export const reflection = z.strictObject({
  goal: z.string(),
  fault: z.enum(['mine', 'the game', 'unclear', 'none']),
  feeling: z.enum(['excited', 'curious', 'neutral', 'bored', 'confused', 'frustrated']),
  next: z.string(),
})
export type Reflection = z.infer<typeof reflection>
export const coldStep = z.strictObject({
  session: z.uuid(),
  frame: z.string(),
  hud: z.array(z.string()),
  seconds: z.number().nonnegative(),
  ask: z.enum(['checkpoint', 'failure']).nullable(),
  ended: z.boolean(),
})
export type ColdStep = z.infer<typeof coldStep>
export const answerRequired = 'Answer the pending prompt with --reflection before continuing.'
export type Answer = Reflection & Pick<ColdStep, 'frame' | 'seconds' | 'ask'> & { tick: number; play?: string }
export type Move = ({ key: string; tap?: never } | { tap: string; key?: never }) & { milliseconds: number }
export type Journal = {
  frames: ColdStep[]
  inputs: Move[]
  reflections: Answer[]
  play: Play
}

export function findings(answers: Answer[], neverStarted: boolean, path: string) {
  const result: Finding[] = []
  const checkpoints = answers.filter((answer) => answer.ask === 'checkpoint')
  const failures = answers.filter((answer) => answer.ask === 'failure')
  const blamed = failures.filter((answer) => answer.fault === 'the game')
  const confused = checkpoints.filter((answer) => answer.feeling === 'confused').length
  const empty = checkpoints.some((answer) => answer.seconds === 20 && !answer.goal.trim())
  if (empty || confused >= 2)
    result.push({
      test: 'coldplay',
      level: 'fail',
      id: 'goal-unclear',
      evidence: { empty, confused },
      fix: 'Compare the first goal with what the game asks the player to do.',
    })
  if (blamed.length * 2 > failures.length)
    result.push({
      test: 'coldplay',
      level: 'warn',
      id: 'blamed-the-game',
      evidence: { blamed: blamed.length, failures: failures.length },
      fix: blamed
        .map(({ tick, play }) => `automata playtest fairness --play ${play ?? path} --tick ${tick}`)
        .join('\n'),
    })
  if (checkpoints.some(({ feeling }, index) => feeling === 'bored' && checkpoints[index - 1]?.feeling === 'bored'))
    result.push({
      test: 'coldplay',
      level: 'warn',
      id: 'boredom',
      evidence: {},
      fix: 'Look for a repeated choice between the two bored checkpoints.',
    })
  if (neverStarted)
    result.push({
      test: 'coldplay',
      level: 'fail',
      id: 'never-started',
      evidence: { wallSeconds: 20 },
      fix: 'Check how the player gets past the first screens.',
    })
  return result
}

const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll(/\s+/g, ' ').replaceAll('<', '&lt;')

export const reportName = 'coldplay.md'

export async function writeReport(files: FolderFiles, folder: string, journal: Journal, neverStarted: boolean) {
  const { play, reflections } = journal
  const issues = findings(reflections, neverStarted, folder + '/play.json')
  const markdown = [
    '# Cold play',
    '',
    '| Frame | Seconds | Prompt | Goal | Fault | Feeling | Next |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...reflections.map(({ frame, seconds, ask, goal, fault, feeling, next }) => {
      const name = frame.slice(folder.length + 1)
      return `| [${name}](${name}) | ${seconds} | ${ask ?? ''} | ${cell(goal)} | ${fault} | ${feeling} | ${cell(next)} |`
    }),
    '',
    '## Findings',
    '',
    ...issues.map(({ level, id, fix }) => `### ${level} · ${id}\n\n${fix.replaceAll('\n', '\n\n')}`),
    '',
  ]
  const write = (name: string, text: string) => files.writeWhole(folder + '/' + name, Buffer.from(text))
  await write('play.json', JSON.stringify(play) + '\n')
  await write(reportName, markdown.join('\n'))
  await write('coldplay.json', JSON.stringify({ ...journal, seed: play.seed, findings: issues }) + '\n')
}
