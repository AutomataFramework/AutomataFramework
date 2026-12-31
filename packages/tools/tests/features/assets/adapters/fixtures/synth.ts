import { audioBrief, options } from './audio.ts'

export const synthFixture = {
  brief: audioBrief('interface', 'A click'),
  options,
  routes: () => ({}),
  charges: [],
  waits: [],
}
