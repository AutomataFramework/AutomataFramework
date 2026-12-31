import { audioBrief, options, sample } from './audio.ts'

const read = 'api.elevenlabs.io/v1/text-to-speech/voice-42'
export const elevenlabsFixture = {
  brief: { ...audioBrief('voice', 'Stay here.'), request: { language: 'en', manner: 'calm' } },
  options,
  settings: { voices: { calm: 'voice-42' } },
  routes: () => ({ [read]: () => new Response(sample) }),
  read,
  charges: [0.0008],
  retryLimit: 0.0024,
  waits: [],
}
