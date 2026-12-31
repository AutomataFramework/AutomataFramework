import { z } from 'zod'
import { elevenlabs } from '../asset-adapters/audio/elevenlabs.ts'
import { stableAudio } from '../asset-adapters/audio/stable-audio.ts'
import { synth } from '../asset-adapters/audio/synth.ts'
import { soundfont } from '../asset-adapters/audio/soundfont.ts'
import type { AssetAdapter } from '../asset-adapters/contract/contract.ts'
import { ambientcg } from '../asset-adapters/stock/ambientcg.ts'
import { polyhaven } from '../asset-adapters/stock/polyhaven.ts'
import { openaiImage } from '../asset-adapters/image/openai-image.ts'
import { pixellab } from '../asset-adapters/image/pixellab.ts'
import { geminiImagen } from '../asset-adapters/image/gemini-imagen.ts'
import { comfyui } from '../asset-adapters/local/comfyui.ts'
import { blender } from '../asset-adapters/local/blender.ts'
import { localSpeech } from '../asset-adapters/local/local-speech.ts'
import { meshy } from '../asset-adapters/model/meshy.ts'
import { tripo } from '../asset-adapters/model/tripo.ts'
import { rodin } from '../asset-adapters/model/rodin.ts'
import { fal } from '../asset-adapters/router/fal.ts'
import { replicate } from '../asset-adapters/router/replicate.ts'

export const builtinAdapters: readonly AssetAdapter[] = [
  ambientcg,
  polyhaven,
  openaiImage,
  geminiImagen,
  pixellab,
  meshy,
  tripo,
  rodin,
  elevenlabs,
  stableAudio,
  synth,
  soundfont,
  fal,
  replicate,
  comfyui,
  blender,
  localSpeech,
]

const text = z.string().trim().min(1)
const references = z.union([text, z.array(text)]).optional()
const flag = z.boolean().optional()
export const input = z.object({
  brief: text.regex(/^[\w-]+(?:\.[\w-]+)?$/).describe('Brief id or id.class.'),
  adapter: text.optional().describe('Adapter name.'),
  pick: text.optional().describe('Stock source:id to fetch.'),
  query: text.optional().describe('Stock search words instead of the brief subject.'),
  model: text.optional().describe('Provider model to use.'),
  seed: z.coerce.number().int().min(0).max(0xffffffff).optional().describe('Unsigned 32-bit generation seed.'),
  input: references.describe('Reference paths, comma-separated or an array.'),
  remesh: z.coerce.number().int().positive().optional().describe('Target triangle count.'),
  confirm: z.coerce.number().nonnegative().optional().describe('Maximum dollars to spend.'),
  clearance: text.optional().describe('Permission to prepare generated files. Use {date} for today.'),
  rig: flag.describe('Request a rigged model.'),
  estimate: flag.describe('Show the plan and estimated cost without running.'),
  dryRun: flag.describe('Preview the request without spending or writing files.'),
  skipStock: flag.describe('Generate without checking for free alternatives.'),
  again: flag.describe('Start a fresh run and advance the default seed.'),
})
