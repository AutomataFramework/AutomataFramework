import { audioBrief, options, sample } from './audio.ts'

const submit = 'api.stability.ai/v2beta/audio/stable-audio/text-to-audio'
const read = 'api.stability.ai/v2beta/audio/results/task-1'
export const stableAudioFixture = {
  brief: audioBrief('ambience', 'Rain on glass'),
  options,
  routes: () => ({
    [submit]: () => Response.json({ id: 'task-1' }, { status: 202 }),
    [read]: () => new Response(sample),
  }),
  read,
  task: { id: 'task-1', submit },
  charges: [0.08],
  waits: [5000],
}
