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
