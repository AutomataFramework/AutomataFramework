import { defineAssetAdapter, type AdapterContext, type AssetBrief, type GenerateOptions } from '../contract/contract.ts'
import { requestAudio, loopPrompt } from './request.ts'
import { audioResult } from './result.ts'

const prices = {
  asOf: '2026-12-31',
  url: 'https://elevenlabs.io/pricing/api',
  voicePerThousandCharacters: 0.08,
  soundPerSecond: 0.002,
  musicPerSecond: 0.0025,
}
const seconds = (brief: AssetBrief) => brief.request.seconds ?? Number(brief.size.seconds ?? 5)

function estimateCost(brief: AssetBrief, _: GenerateOptions, context: Pick<AdapterContext, 'setting'>) {
  const override = context.setting('perCallUsd')
  if (typeof override === 'number') return override
  if (brief.capability === 'voice') return (brief.subject.length * prices.voicePerThousandCharacters) / 1000
  return seconds(brief) * (brief.capability === 'music' ? prices.musicPerSecond : prices.soundPerSecond)
}

function generation(brief: AssetBrief, options: GenerateOptions, context: AdapterContext) {
  const { language, manner = 'conversational', loop = false } = brief.request
  if (brief.capability === 'voice') {
    const model = options.model ?? 'eleven_v3'
    const supportsLanguage = model !== 'eleven_multilingual_v2' && model !== 'multilingual_v2'
    const voices = context.setting('voices')
    const voice =
      voices && typeof voices === 'object' && !Array.isArray(voices)
        ? Object.entries(voices).find(([name]) => name === manner)?.[1]
        : undefined
    if (typeof voice !== 'string' || !voice.trim())
      throw Error('Set adapters.elevenlabs.voices.' + manner + ' to a voice ID.')
    return {
      path: 'text-to-speech/' + encodeURIComponent(voice.trim()),
      body: {
        text: brief.subject,
        language_code:
          supportsLanguage && language && /^[a-z]{2}$/i.test(language) ? language.toLowerCase() : undefined,
        model_id: model,
        seed: options.seed,
      },
    }
  }
  if (brief.capability === 'music')
    return {
      path: 'music',
      body: {
        prompt: loopPrompt(brief),
        music_length_ms: Math.round(seconds(brief) * 1000),
        model_id: options.model ?? 'music_v2',
      },
    }
  return {
    path: 'sound-generation',
    body: {
      text: brief.prompt,
      duration_seconds: seconds(brief),
      loop,
      model_id: options.model ?? 'eleven_text_to_sound_v3',
    },
  }
}

const key = 'ELEVENLABS_API_KEY'
export const elevenlabs = defineAssetAdapter({
  name: 'elevenlabs',
  label: 'ElevenLabs',
  capabilities: ['sound', 'voice', 'music'],
  authMode: 'api-key',
  source: 'generated',
  hosts: ['api.elevenlabs.io'],
  secrets: [key],
  estimateCost,
  async generate(brief, options, context) {
    const { path, body } = generation(brief, options, context)
    const cost = estimateCost(brief, options, context)
    const headers = { 'xi-api-key': context.secret(key), 'content-type': 'application/json' }
    const response = await requestAudio(
      context,
      'https://api.elevenlabs.io/v1/' + path,
      { method: 'POST', headers, body: JSON.stringify(body) },
      cost,
    )
    const bytes = new Uint8Array(await response.arrayBuffer())
    return audioResult(brief, options.seed, bytes, 'ElevenLabs', body.model_id, cost)
  },
})
