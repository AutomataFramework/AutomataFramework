import { expect, test } from 'bun:test'
import { failureLog, type Pipeline } from '../../../src/render/failures/log.ts'

const pipeline = (program: string, state = 'solid'): Pipeline => ({
  id: program + ' | ' + state,
  program,
  state,
  about: `The shader "${program}" did not build.`,
  text: 'text of ' + program,
})
const failed = (program: string) =>
  `THREE.WebGPURenderer: Render pipeline creation failed (renderPipeline_${program}_7): not valid`
const invalid = (program: string, encoder: string) =>
  `Uncaptured WebGPU GPUValidationError: [Invalid RenderPipeline "renderPipeline_${program}_7"] in [CommandEncoder "${encoder}"]`
const lost = (encoder: string) =>
  `Uncaptured WebGPU GPUValidationError: [Invalid CommandBuffer from CommandEncoder "${encoder}"]`

function log(...programs: Pipeline[]) {
  const written: string[] = []
  const failures = failureLog((text) => written.push(text))
  for (const program of programs) failures.ask(program)
  return { failures, written }
}

test('the lines of one failure are one console error, also when the last one comes a frame late', () => {
  const [bad, good] = [pipeline('bad_one'), pipeline('good')]
  const { failures, written } = log(bad, good)
  failures.line(failed('bad_one'))
  failures.line(invalid('bad_one', 'renderContext_0'))
  failures.close()
  failures.line(lost('renderContext_0'))
  failures.close()
  expect(written).toHaveLength(1)
  expect(written[0]).toStartWith('The shader "bad_one" did not build.\n')
  expect(failures.ofProgram('bad_one')?.lines).toHaveLength(3)
  expect(failures.ofProgram('good')).toBeUndefined()
})

test('a line that names no program waits for the failure of its frame, and is written as it came without one', () => {
  const { failures, written } = log(pipeline('bad'))
  failures.line(lost('renderContext_1'))
  failures.line('Uncaptured WebGPU GPUValidationError: invalid pipeline in [CommandEncoder "renderContext_0"]')
  failures.line(failed('bad'))
  failures.close()
  expect(written).toHaveLength(1)
  expect(written[0]).toContain('invalid pipeline')
  expect(written[0]).toContain('Invalid CommandBuffer')
  failures.line(lost('renderContext_0'))
  failures.close()
  expect(written).toHaveLength(1)
  expect(failures.ofProgram('bad')?.lines).toContain(lost('renderContext_0'))
  failures.line(lost('renderContext_9'))
  expect(written).toHaveLength(1)
  failures.close()
  expect(written[1]).toBe(lost('renderContext_9'))
})

test('a broken text fails with every draw state, and a state that is not valid fails alone', () => {
  const { failures } = log()
  const shader = pipeline('shader')
  failures.shader(shader, 'missingValue')
  expect(failures.recall({ ...pipeline('other', 'clear'), text: shader.text! })?.lines).toEqual(['missingValue'])
  const state = pipeline('state', 'clear')
  failures.ask(state)
  failures.line(failed('state'))
  expect(failures.recall({ ...pipeline('twin', 'clear'), text: state.text! })).toBeDefined()
  expect(failures.recall({ ...pipeline('twin', 'solid'), text: state.text! })).toBeUndefined()
})

test('a late labelled line follows the newest pipeline of the program', () => {
  const first = pipeline('shared')
  const second = pipeline('shared', 'blended')
  const { failures } = log(first)
  failures.line(failed('shared'))
  failures.ask(second)
  failures.line(failed('shared'))
  failures.line(invalid('shared', 'encoder'))
  expect(failures.recall(first)?.lines).toHaveLength(1)
  expect(failures.recall(second)?.lines).toHaveLength(2)
})
