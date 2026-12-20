import { test, expect } from 'bun:test'
import { createSpeech } from '../../../src/features/speech/speech.ts'

test('C54: speech keeps the newest talk, bounds game lines and ignores cancelled callbacks', () => {
  const heard: string[] = []
  const done: (() => void)[] = []
  const queue = createSpeech(
    {
      say(words, language, end) {
        heard.push(words + language)
        done.push(end!)
      },
      stop() {
        heard.push('stop')
      },
    },
    () => '!',
  )
  queue.say('cue', 'game')
  queue.say('old', 'talk')
  queue.say('new', 'talk')
  expect(heard).toEqual(['cue!'])
  done[0]!()
  queue.say('next', 'talk')
  done[1]!()
  for (const words of ['one', 'two', 'three', 'four']) queue.say(words, 'game')
  done[2]!()
  expect(heard).toEqual(['cue!', 'new!', 'stop', 'next!', 'two!'])
  queue.say('focus', 'menu')
  done[3]!()
  done[4]!()
  expect(heard.slice(5)).toEqual(['stop', 'focus!'])
})

test('C54: talk takes priority without discarding any of three waiting game lines', () => {
  const heard: string[] = []
  let finish: (() => void) | undefined
  const queue = createSpeech(
    {
      stop() {},
      say(words, _, done) {
        heard.push(words)
        finish = done
      },
    },
    () => 'en',
  )
  for (const word of ['current', 'one', 'two', 'three']) queue.say(word, 'game')
  queue.say('talk', 'talk')
  for (let index = 0; index < 4; index++) finish?.()
  expect(heard).toEqual(['current', 'talk', 'one', 'two', 'three'])
})
